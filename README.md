# AnsSolver

## Backend Setup

1.  **Navigate to the backend directory:**
    ```bash
    cd backend
    ```
2.  **Create a virtual environment and activate it:**
    ```bash
    python -m venv .venv && source .venv/bin/activate
    ```
3.  **Install the dependencies:**
    ```bash
    pip install -e .
    ```
4.  **Configure the environment variables:**
    Create a `.env` file by copying the `.env.example` file:
    ```bash
    cp .env.example .env
    ```
    Then, edit the `.env` file to add your `GEMINI_API_KEY`.
5.  **Run the backend server:**
    ```bash
    python -m app
    ```
    The backend will be running on `http://localhost:8000`.

## Frontend Setup

1.  **Navigate to the frontend directory:**
    ```bash
    cd frontend
    ```
2.  **Install the dependencies:**
    ```bash
    npm install
    ```
3.  **Run the frontend development server:**
    ```bash
    npm run dev -- --host --port 5173
    ```
    The frontend will be running on `http://localhost:5173`.
