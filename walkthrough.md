# Day 5 Challenge: Zoho SDR Voice Agent

I have successfully transformed the previous "Carbucks" agent into a **Sales Development Representative (SDR) for Zoho Corporation** with a completely revamped UI.

## Features Implemented

1.  **Zoho Knowledge Base**:
    *   Gathered real data about Zoho Corporation (Overview, Products, Pricing, FAQ).
    *   Stored in `backend/src/zoho_data.json`.

2.  **SDR Persona**:
    *   The agent acts as a friendly Zoho representative.
    *   It greets users, asks about their needs, and answers questions using the knowledge base.

3.  **Lead Capture & Visualization**:
    *   **Backend**: Collects key details (Name, Company, Email, Role, Use Case, Team Size, Timeline) and emits real-time events (`LEAD_UPDATE`, `LEAD_SUBMITTED`).
    *   **Frontend**: A new `LeadForm` component displays these fields filling out in real-time as the user speaks.

4.  **UI Revamp**:
    *   **Theme**: Fresh, modern "SaaS" aesthetic with Blue/Teal gradients and glassmorphism.
    *   **Logo**: Animated Zoho logo.
    *   **Layout**: Replaced the coffee shop layout with a professional SDR dashboard.
    *   **Control Panel**: Styled inside a glass box.

## Files Modified/Created

*   `backend/src/zoho_data.json`: [NEW] Company data.
*   `backend/src/agent.py`: [MODIFIED] SDR logic + Event emission.
*   `frontend/components/app/lead-form.tsx`: [NEW] Real-time lead form.
*   `frontend/components/app/zoho-logo.tsx`: [NEW] Animated logo.
*   `frontend/components/app/custom-layout.tsx`: [MODIFIED] New main layout.
*   `frontend/components/app/welcome-view.tsx`: [MODIFIED] New landing page.
*   `frontend/components/app/session-view.tsx`: [MODIFIED] Cleaned up old components.

## How to Run

1.  **Backend**:
    ```bash
    cd backend
    uv run python src/agent.py dev
    ```
2.  **Frontend**:
    ```bash
    cd frontend
    npm run dev
    ```
3.  Open `http://localhost:3000`.

## Example Conversation Flow

**Agent:** "Hi there! Welcome to Zoho. I'm your virtual assistant. What brings you here today?"
**User:** "I'm looking for a CRM for my small business."
**Agent:** "That's great! Zoho CRM is perfect for small businesses. How big is your team?"
*(Watch the "Team Size" field update in the UI)*
**User:** "Just 5 people."
...
**User:** "That's all, thanks."
**Agent:** "Thanks [Name]. I've noted you're looking for a CRM for your team of 5. We'll be in touch!"
*(Lead submitted checkmark appears)*
