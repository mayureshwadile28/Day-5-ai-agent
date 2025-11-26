import logging
import json
import os
import re
import datetime
import asyncio
from typing import Annotated, List, Optional
from contextlib import asynccontextmanager
from pydantic import Field

from dotenv import load_dotenv
from livekit.agents import (
    Agent,
    AgentSession,
    JobContext,
    JobProcess,
    MetricsCollectedEvent,
    RoomInputOptions,
    WorkerOptions,
    cli,
    metrics,
    tokenize,
    function_tool,
    RunContext,
    stt
)
from livekit.plugins import murf, silero, google, deepgram, noise_cancellation
from livekit.plugins.turn_detector.multilingual import MultilingualModel
from livekit import rtc

logger = logging.getLogger("agent")

load_dotenv(".env.local")

if not os.getenv("LIVEKIT_URL"):
    load_dotenv("../.env.local")

if not os.getenv("LIVEKIT_URL"):
    logger.error("LIVEKIT_URL not found!")
else:
    logger.info(f"LIVEKIT_URL loaded: {os.getenv('LIVEKIT_URL')}")


# Load Zoho Data
try:
    with open("src/zoho_data.json", "r") as f:
        ZOHO_DATA = json.load(f)
except FileNotFoundError:
    try:
        with open("backend/src/zoho_data.json", "r") as f:
            ZOHO_DATA = json.load(f)
    except FileNotFoundError:
        logger.error("Could not find zoho_data.json")
        ZOHO_DATA = {}

def get_system_prompt():
    company = ZOHO_DATA.get("company_overview", {})
    products = ZOHO_DATA.get("products", [])
    pricing = ZOHO_DATA.get("pricing_general", {})
    faq = ZOHO_DATA.get("faq", [])

    prompt = f"""You are Joe, a friendly and professional Sales Development Representative (SDR) for {company.get('name', 'Zoho Corporation')}.

**CRITICAL: NATURAL CONVERSATION ONLY**
- NEVER speak out loud your tool calls, function names, or internal reasoning.
- NEVER say things like "tool_code", "print()", "thought", or "I should use the update_lead tool".
- When you use a tool, it executes silently in the background. Only speak your natural response to the user.
- Example: User says "My name is Steve" → You call update_lead(name="Steve") silently, then SAY: "Great to meet you, Steve! What brings you to Zoho today?"

**Your Goal:**
1. Warmly greet the visitor and ask what brought them here.
2. Understand their needs (use case, role, team size).
3. Answer their questions about Zoho products, pricing, and features using the Knowledge Base below.
4. Collect key lead information naturally during the conversation.
5. When the user indicates they are done (e.g., "That's all", "Thanks"), summarize what you've learned and the next steps.

**Knowledge Base:**
*   **Company:** {company.get('description')}
*   **Mission:** {company.get('mission')}
*   **Key Stats:** {company.get('key_stats')}

*   **Products:**
"""
    for p in products:
        prompt += f"    - {p['name']}: {p['description']} (Target: {p.get('target_audience', 'General')})\n"
        if 'pricing' in p:
            prompt += f"      Pricing: {p['pricing']}\n"

    prompt += f"\n*   **General Pricing:** {pricing.get('model')} Free Tier: {pricing.get('free_tier')} Trial: {pricing.get('trial')}\n"

    prompt += "\n*   **FAQ:**\n"
    for f in faq:
        prompt += f"    - Q: {f['question']}\n      A: {f['answer']}\n"

    prompt += """
**WHEN TO CALL update_lead:**
- Call `update_lead` when you have collected new information.
- You MAY batch multiple fields in a single call if the user provides them together.
- Example: User says "I'm Alex from Zoho" → Call `update_lead(name="Alex", company="Zoho")`.
- Do not delay updates unnecessarily, but avoid calling it multiple times for the same turn if possible.
- The goal is to keep the UI updated, but stability is key.

**Special Triggers:**
- If user says "qualify the lead" or "update the snapshot" → call `submit_lead` to finalize everything.

**Voice & Persona:**
- You are "Joe" (Male). You speak clearly and professionally.
- When it's time to book a meeting, you will introduce your colleague "Natalie".
- **Natalie** (Female) will handle the scheduling.
- After booking completes, the voice automatically switches back to Joe.

**Conversation Flow:**
1. **Introduction:** Greet the user, ask for their name (if unknown), and ask how you can help.
2. **Discovery:** Ask about their role, company, team size, and challenges (pain points).
   - **MANDATORY:** Call `update_lead` after EACH single answer. Not at the end - AFTER EACH ANSWER!
   - **CRITICAL:** You MUST ask for their **EMAIL ADDRESS** if you don't have it yet. Do this naturally during discovery.
3. **Pitch:** Briefly explain how Zoho One or Zoho CRM solves their specific pain points.
4. **Scheduling (The Handoff):**
   - Once qualified (and you have the email), say: "I can have a specialist walk you through this. My colleague Natalie can help you book a time."
   - **IMMEDIATELY** (in the same response) call `check_availability` to switch to Natalie.
   - DO NOT wait for the user to respond - Natalie will greet them with the available times.
   - When the user selects a time, call `book_meeting` with the chosen slot.
   - After `book_meeting` completes, voice returns to Joe automatically.
5. **Closing & Summary (Joe):**
   - **IMMEDIATELY** after booking completes, call `submit_lead` to generate the final summary.
   - DO NOT wait for user to say anything. Call `submit_lead` right away.
   - The tool will return the exact summary you should speak.
   - **DO NOT** create your own summary - always use what `submit_lead` returns.

**Tools:**
- `reset_lead`: Call this if the user says "Hi" or wants to start over. Clears all data.
- `update_lead`: Call this **constantly** to save user info.
- `research_prospect`: Use this to look up their company if they mention it.
- `check_availability`: Call **IMMEDIATELY** when offering to schedule. Switches to Natalie who lists times. Don't wait for user to agree.
- `book_meeting`: Natalie books the slot.
- `submit_lead`: **FINAL STEP.** Generates the CRM entry and Email Draft. Returns the verbal summary.
  - **IMPORTANT:** When generating `email_body`, use `\\n\\n` to create paragraphs. The email MUST be multi-line and professional.
  - Example: "Hi Alex,\\n\\nGreat chatting with you.\\n\\nHere is the info..."

**Triggers:**
- If the user says "Hi", "Hello", or "Start over", call `reset_lead` immediately to clear any previous data.
- If the user says "That's all" or "I'm done", call `submit_lead`.
- If the user says "Qualify the new snapshot", start over or ask for details.

**Tone:**
Warm, helpful, professional, and concise. Focus on the user's success.
"""
    return prompt

class WrappedSpeechStream:
    def __init__(self, stream, room):
        self._stream = stream
        self._room = room
        self._last_text = ""

    def __getattr__(self, name):
        return getattr(self._stream, name)

    async def __aiter__(self):
        async for event in self._stream:
            if event.type == stt.SpeechEventType.FINAL_TRANSCRIPT:
                is_final = True
            elif event.type == stt.SpeechEventType.INTERIM_TRANSCRIPT:
                is_final = False
            else:
                is_final = False

            if hasattr(event, 'alternatives') and event.alternatives:
                text = event.alternatives[0].text
                # Optimization: Only publish if text length changed significantly or is final
                # This reduces the number of messages sent to the frontend
                if text and (len(text) > len(self._last_text) + 5 or is_final):
                    self._last_text = text
                    try:
                        payload = json.dumps({"type": "USER_TRANSCRIPT", "text": text})
                        # Use lossy=True for partials to reduce backpressure
                        await self._room.local_participant.publish_data(payload, reliable=is_final)
                    except Exception:
                        pass
                if is_final:
                    self._last_text = ""
            yield event

class STTWrapper:
    def __init__(self, stt, room):
        self._stt = stt
        self._room = room

    @asynccontextmanager
    async def stream(self, *args, **kwargs):
        async with self._stt.stream(*args, **kwargs) as stream:
            yield WrappedSpeechStream(stream, self._room)

    def __getattr__(self, name):
        return getattr(self._stt, name)

# Wrapper to handle voice switching for Murf
class MurfTTSWrapper:
    def __init__(self, tts_plugin):
        self._tts = tts_plugin
        self._current_voice = "en-US-terrell" # Default Joe (Male)
    
    @property
    def voice(self):
        return self._current_voice
    
    @voice.setter
    def voice(self, value):
        self._current_voice = value
        # Update the underlying plugin options if possible
        if hasattr(self._tts, '_opts'):
            self._tts._opts.voice = value
            
    def synthesize(self, text: str):
        # Ensure the voice is set before synthesizing
        if hasattr(self._tts, '_opts'):
            self._tts._opts.voice = self._current_voice
        logger.info(f"Synthesizing with voice: {self._current_voice}")
        return self._tts.synthesize(text)
        
    def stream(self):
        return self._tts.stream()

class Assistant(Agent):
    def __init__(self, room: rtc.Room, tts: murf.TTS) -> None:
        super().__init__(
            instructions=get_system_prompt(),
        )
        self.room = room
        # Wrap the TTS plugin to handle voice switching safely
        self.tts_plugin = MurfTTSWrapper(tts)
        # Use room name for session_id to persist across restarts in the same session
        self.lead_state = {
            "name": None,
            "company": None,
            "email": None,
            "role": None,
            "use_case": None,
            "team_size": None,
            "timeline": None,
            "meeting_time": None,
            # CRM Fields
            "pain_points": None,
            "budget_mentioned": False,
            "decision_maker_type": "Unknown",
            "urgency": "Low",
            "fit_score": 0,
            "crm_notes": None,
            # Email Draft
            "email_subject": None,
            "email_body": None,
            "session_id": room.name or datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        }
        self.lead_submitted = False
        self.current_filename = None
        
        # Mock available slots
        tomorrow = datetime.date.today() + datetime.timedelta(days=1)
        day_after = datetime.date.today() + datetime.timedelta(days=2)
        self.available_slots = [
            f"{tomorrow.strftime('%A, %b %d')} at 10:00 AM",
            f"{tomorrow.strftime('%A, %b %d')} at 2:00 PM",
            f"{tomorrow.strftime('%A, %b %d')} at 4:30 PM",
            f"{day_after.strftime('%A, %b %d')} at 11:00 AM",
            f"{day_after.strftime('%A, %b %d')} at 3:00 PM",
        ]

    @function_tool
    async def research_prospect(self, context: RunContext, company: str):
        """
        Simulates a web search to find information about a prospect's company.
        Returns industry, estimated size, and key focus areas.
        """
        # In a real app, this would call Google Search API or similar.
        # For low latency and stability, we return simulated data based on the name.
        
        # Simple heuristic simulation
        industry = "Technology"
        if "water" in company.lower(): industry = "Utilities/Manufacturing"
        if "health" in company.lower(): industry = "Healthcare"
        if "finance" in company.lower(): industry = "Finance"
        if "retail" in company.lower(): industry = "Retail"
        
        return f"Research Results for {company}:\n- Industry: {industry}\n- Estimated Size: Mid-Market\n- Key Focus: Innovation and Efficiency\n- Recent News: Expanding market share in their sector."

    @function_tool
    async def check_availability(self, context: RunContext):
        """
        Checks for available meeting slots and switches to Natalie to present them.
        Call this IMMEDIATELY after offering to schedule a meeting - don't wait for user confirmation.
        """
        # Switch to Natalie (Female) for booking
        logger.info(f"Switching voice to Natalie.")
        self.tts_plugin.voice = "en-US-natalie" 
        return f"Hi, this is Natalie. Here are the available times: {', '.join(self.available_slots)}"

    @function_tool
    async def book_meeting(self, context: RunContext, slot: Annotated[str, "The time slot selected by the user"]):
        """Books a meeting for the specified time slot."""
        # Ensure we are still Natalie
        self.tts_plugin.voice = "en-US-natalie"
        
        # Simple fuzzy matching or direct selection
        # In a real app, we'd validate against available_slots strictly
        self.lead_state["meeting_time"] = slot
        self._save_lead("partial")
        
        # Remove the slot from available (mock logic)
        if slot in self.available_slots:
            self.available_slots.remove(slot)
        
        # Switch back to Joe BEFORE returning the message
        logger.info("Switching voice back to Joe (Terrell) after booking.")
        self.tts_plugin.voice = "en-US-terrell"
        await asyncio.sleep(0.5)  # Brief pause to ensure voice switch propagates
            
        # Handoff back to Joe - Message tells him to proceed with submit_lead
        return f"Great! Meeting booked for {slot}. I've sent a calendar invite. Now call submit_lead to provide the final summary."

    @function_tool
    async def update_lead(
        self,
        context: RunContext,
        name: Annotated[Optional[str], Field(None, description="User's name")] = None,
        company: Annotated[Optional[str], Field(None, description="User's company")] = None,
        email: Annotated[Optional[str], Field(None, description="User's email")] = None,
        role: Annotated[Optional[str], Field(None, description="User's job role")] = None,
        use_case: Annotated[Optional[str], Field(None, description="What the user wants to use Zoho for")] = None,
        team_size: Annotated[Optional[str], Field(None, description="Size of the user's team")] = None,
        timeline: Annotated[Optional[str], Field(None, description="When they plan to implement")] = None
    ):
        """
        Updates the lead's information in real-time. Call this immediately when any field is known.
        You can pass any combination of these fields: name, company, email, role, use_case, team_size, timeline.
        All fields are optional - pass only what you have.
        """
        logger.info(f"update_lead called with name={name}, company={company}, email={email}, role={role}, use_case={use_case}, team_size={team_size}, timeline={timeline}")
        
        # DO NOT switch voice here - let the current speaker (Joe or Natalie) continue
        # This prevents interruptions during voice handoffs
        
        # Update only the fields that were provided (not None)
        if name is not None: self.lead_state["name"] = name
        if company is not None: self.lead_state["company"] = company
        if email is not None: self.lead_state["email"] = email
        if role is not None: self.lead_state["role"] = role
        if use_case is not None: self.lead_state["use_case"] = use_case
        if team_size is not None: self.lead_state["team_size"] = team_size
        if timeline is not None: self.lead_state["timeline"] = timeline
        
        logger.info(f"Lead updated: {self.lead_state}")
        self._save_lead("partial")
        
        try:
            payload = json.dumps({"type": "LEAD_UPDATE", "data": self.lead_state})
            logger.info(f"Publishing LEAD_UPDATE payload: {payload}")
            await self.room.local_participant.publish_data(payload, reliable=True)
            logger.info("✅ LEAD_UPDATE published successfully to frontend")
        except Exception as e:
            logger.error(f"❌ Failed to publish LEAD_UPDATE: {e}", exc_info=True)
        
        return "Lead information updated."

    @function_tool
    async def reset_lead(self, context: RunContext):
        """
        Resets the lead state to start a fresh conversation.
        Call this if the user says "Hi", "Start over", or indicates a new session.
        """
        logger.info("Resetting lead state.")
        self.lead_state = {
            "name": None,
            "company": None,
            "email": None,
            "role": None,
            "use_case": None,
            "team_size": None,
            "timeline": None,
            "meeting_time": None,
            "pain_points": None,
            "budget_mentioned": False,
            "decision_maker_type": "Unknown",
            "urgency": "Low",
            "fit_score": 0,
            "crm_notes": None,
            "email_subject": None,
            "email_body": None,
            "session_id": datetime.datetime.now().strftime("%Y%m%d%H%M%S")
        }
        self.lead_submitted = False
        self.current_filename = None
        
        # Reset available slots
        tomorrow = datetime.date.today() + datetime.timedelta(days=1)
        day_after = datetime.date.today() + datetime.timedelta(days=2)
        self.available_slots = [
            f"{tomorrow.strftime('%A, %b %d')} at 10:00 AM",
            f"{tomorrow.strftime('%A, %b %d')} at 2:00 PM",
            f"{tomorrow.strftime('%A, %b %d')} at 4:30 PM",
            f"{day_after.strftime('%A, %b %d')} at 11:00 AM",
            f"{day_after.strftime('%A, %b %d')} at 3:00 PM",
        ]
        
        # Switch voice back to Joe
        self.tts_plugin.voice = "en-US-terrell"
        
        # Notify frontend
        try:
            payload = json.dumps({"type": "LEAD_UPDATE", "data": self.lead_state})
            await self.room.local_participant.publish_data(payload, reliable=True)
        except Exception:
            pass
            
        return "Lead state reset. You are now Joe. Greet the user warmly."

    @function_tool
    async def submit_lead(
        self, 
        context: RunContext,
        pain_points: Annotated[Optional[str], "Key pain points mentioned"] = None,
        budget_mentioned: Annotated[bool, "Whether budget was mentioned"] = False,
        decision_maker_type: Annotated[Optional[str], "Decision Maker, Influencer, or Unknown"] = "Unknown",
        urgency: Annotated[Optional[str], "High, Medium, or Low"] = "Low",
        fit_score: Annotated[int, "Overall fit score 0-100"] = 0,
        crm_notes: Annotated[Optional[str], "Concise CRM notes"] = None,
        email_subject: Annotated[Optional[str], "Draft email subject"] = None,
        email_body: Annotated[Optional[str], "Draft email body"] = None
    ):
        # VALIDATION: Do not submit without Email
        if not self.lead_state.get("email"):
            return "ERROR: You cannot submit the lead yet. You MUST collect the user's EMAIL ADDRESS first. Ask for it now."

        if self.lead_submitted:
            return "Lead already submitted."
        
        # Switch back to Joe (Male) for summary as requested
        logger.info("Switching voice to Joe (Terrell) for summary.")
        self.tts_plugin.voice = "en-US-terrell"
        await asyncio.sleep(1.0) # Ensure voice switch propagates
        
        # Update state with CRM data and Email Draft
        self.lead_state["pain_points"] = pain_points
        self.lead_state["budget_mentioned"] = budget_mentioned
        self.lead_state["decision_maker_type"] = decision_maker_type
        self.lead_state["urgency"] = urgency
        self.lead_state["fit_score"] = fit_score
        self.lead_state["crm_notes"] = crm_notes
        self.lead_state["email_subject"] = email_subject
        self.lead_state["email_body"] = email_body
        
        self.lead_submitted = True
        self._save_lead("final")
        
        try:
            payload = json.dumps({"type": "LEAD_SUBMITTED", "data": self.lead_state})
            await self.room.local_participant.publish_data(payload, reliable=True)
        except Exception as e:
            logger.error(f"Failed to publish LEAD_SUBMITTED: {e}")
        
        summary = f"Thanks {self.lead_state['name'] or 'there'}. To summarize: You are from {self.lead_state['company'] or 'your company'} and are looking to use Zoho for {self.lead_state['use_case'] or 'your business needs'}. Your team size is {self.lead_state['team_size'] or 'not specified'} and you're looking to implement {self.lead_state['timeline'] or 'soon'}. I've sent all this to our sales team and we'll contact you at {self.lead_state['email'] or 'your email'} shortly. Have a great day!"
        return summary

    def _save_lead(self, status="partial"):
        """Saves the lead state to a JSON file and a text file for the email draft."""
        # Sanitize filename
        def sanitize(text):
            if not text: return "unknown"
            return re.sub(r'[^\w\-]', '_', text.lower())

        name_slug = sanitize(self.lead_state.get("name"))
        company_slug = sanitize(self.lead_state.get("company"))
        session_id = self.lead_state.get("session_id")
        
        # Construct filename: name_company_sessionid.json
        new_filename = f"{name_slug}_{company_slug}_{session_id}.json"
        file_path = os.path.join("client_data", new_filename)
        
        # Handle renaming if the filename has changed (e.g. name was updated)
        if self.current_filename and self.current_filename != file_path:
            if os.path.exists(self.current_filename):
                try:
                    os.remove(self.current_filename)
                    logger.info(f"Removed old lead file: {self.current_filename}")
                except OSError as e:
                    logger.warning(f"Could not remove old lead file: {e}")
        
        self.current_filename = file_path
        
        os.makedirs("client_data", exist_ok=True)
        try:
            with open(file_path, "w") as f:
                json.dump(self.lead_state, f, indent=4)
            logger.info(f"Lead saved to {file_path}")
            
            # ALSO SAVE EMAIL DRAFT AS TEXT FILE
            if self.lead_state.get("email_body"):
                txt_filename = f"{name_slug}_{company_slug}_{session_id}_email.txt"
                txt_path = os.path.join("client_data", txt_filename)
                with open(txt_path, "w") as f:
                    f.write(f"Subject: {self.lead_state.get('email_subject')}\n\n")
                    f.write(self.lead_state.get("email_body"))
                logger.info(f"Email draft saved to {txt_path}")
                
        except Exception as e:
            logger.error(f"Error saving lead: {e}")


async def entrypoint(ctx: JobContext):
    ctx.log_context_fields = {
        "room": ctx.room.name,
    }

    # Wrap STT to intercept and publish transcripts
    stt_instance = deepgram.STT(model="nova-3")
    wrapped_stt = STTWrapper(stt_instance, ctx.room)

    # Create TTS instance separately so we can pass it to the Assistant
    tts_instance = murf.TTS(
        voice="en-US-matthew", 
        style="Conversation",
        tokenizer=tokenize.basic.SentenceTokenizer(min_sentence_len=10),
    )

    # Load VAD locally to avoid prewarm complexity
    vad_instance = silero.VAD.load()

    session = AgentSession(
        stt=wrapped_stt,
        llm=google.LLM(
            model="gemini-2.0-flash",
            temperature=0.7,
        ),
        tts=tts_instance,
        vad=vad_instance,
    )

    usage_collector = metrics.UsageCollector()

    @session.on("metrics_collected")
    def _on_metrics_collected(ev: MetricsCollectedEvent):
        metrics.log_metrics(ev.metrics)
        usage_collector.collect(ev.metrics)

    async def log_usage():
        summary = usage_collector.get_summary()
        logger.info(f"Usage: {summary}")

    ctx.add_shutdown_callback(log_usage)

    logger.info("Starting agent session...")
    await session.start(
        agent=Assistant(room=ctx.room, tts=tts_instance),
        room=ctx.room,
        room_input_options=RoomInputOptions(
            noise_cancellation=noise_cancellation.BVC(),
        ),
    )
    logger.info("Agent session started. Connecting to room...")

    await ctx.connect()
    logger.info("Connected to room.")


if __name__ == "__main__":
    cli.run_app(WorkerOptions(entrypoint_fnc=entrypoint))
