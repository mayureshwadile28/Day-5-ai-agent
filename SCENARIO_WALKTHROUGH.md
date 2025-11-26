# Zoho SDR Agent - Scenario Walkthrough

This document outlines the expected behavior, UI transitions, and data flow of your Zoho SDR Agent ("Joe").

## 1. Initial State (Idle)
*   **Visual:** The screen shows the **Central Console** (circular visualizer) in the **CENTER** of the screen.
*   **Status:** The agent is listening but not yet engaged in a deep conversation.
*   **User Action:** You click "Connect" and start speaking.

## 2. Conversation Phase (The Pitch)
*   **Trigger:** You start speaking (e.g., "Hi, I'm interested in Zoho CRM").
*   **UI Transition:**
    *   **Central Console:** Slides to the **LEFT**.
    *   **Agent Transcript:** Slides in from the **RIGHT**.
    *   **User Voice Text:** Appears **BELOW** the console (moving with it to the left).
*   **Agent Behavior:**
    *   **Persona:** "Joe" greets you warmly.
    *   **Knowledge:** Answers questions about Zoho products, pricing, and free tiers using the `zoho_data.json` knowledge base.
    *   **Data Collection:** Naturally asks for:
        *   Name (Mandatory)
        *   Company
        *   Email
        *   Role
        *   Use Case
        *   Team Size
        *   Timeline

## 3. Qualification Phase (The Trigger)
*   **User Action:** You provide the details.
*   **Trigger Command:** You say **"That's all"** or **"Qualify the new snapshot"**.
*   **Agent Logic:**
    *   **Check:** The agent checks if it has all 7 mandatory fields.
    *   **Missing Info:** If the **Name** (or other key info) is missing, the agent will **STOP** and ask for it: *"Before I generate the snapshot, may I have your name?"*
    *   **Complete:** Once all data is present, it proceeds.

## 4. Summary & Snapshot Phase (The Close)
*   **Action:** Agent calls the `submit_lead` function.
*   **UI Transition (The "Mandatory Pattern"):**
    *   **Agent Transcript:** Disappears (slides out).
    *   **Central Console:** Slides back to the **CENTER**.
    *   **User Voice Text:** Slides back to the **CENTER**.
    *   **Lead Snapshot:** Slides in from the **RIGHT** sidebar.
*   **Visuals:** The Right Sidebar now displays the **"Qualified Lead Snapshot"** card with all the collected details (Name, Role, Company, etc.) in a dark, glassmorphism theme.
*   **Audio:** The agent gives a verbal summary: *"Thanks [Name], to summarize... I've saved this for our sales team."*
*   **Data Storage:** A JSON file is automatically created in `backend/client_data/` named `[client_name]_[company]_[date].json`.

## 5. End of Call
*   **Visual:** The "Qualified Lead Snapshot" remains visible on the right for you to review.
*   **Status:** The lead is securely saved, and the agent is ready for the next call or disconnect.
