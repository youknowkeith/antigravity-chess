# Antigravity Chess - Multiplayer Setup Guide

This is a 4-Player Chess game with a Node.js backend for multiplayer support.

## Prerequisites
You need to have **Node.js** installed on your computer.
- Download it here: [https://nodejs.org/](https://nodejs.org/) (The "LTS" version is recommended).

## How to Run Locally (For you and friends on the same WiFi)

1.  **Open Terminal**: Open your command prompt or terminal app.
2.  **Navigate to the folder**: Type `cd ` followed by the path to this folder.
    - Example: `cd Desktop/antigravity_chess`
3.  **Install Dependencies**: Run the following command to download the necessary code libraries:
    ```bash
    npm install
    ```
4.  **Start the Server**: Run this command to start the game server:
    ```bash
    npm start
    ```
5.  **Play**:
    - Open your web browser (Chrome, Firefox, Safari).
    - Go to: `http://localhost:3000`
    - To play with others on the **same WiFi**, find your computer's local IP address (e.g., `192.168.1.5`) and have them visit `http://192.168.1.5:3000`.

## How to Put it on the Internet (For friends anywhere)

Since this game uses a "Server" to manage the rooms, you cannot just upload the files to a static website host like GitHub Pages or Wix. You need a host that supports **Node.js**.

**Easiest Free/Cheap Options:**
1.  **Railway.app** or **Render.com**:
    - Create an account.
    - Upload this code to GitHub.
    - Connect your GitHub repository to Railway/Render.
    - It will automatically detect `package.json` and start the server.
    - It will give you a public URL (e.g., `https://my-chess-game.onrender.com`) that you can share with anyone.

## Game Rules
- **Movement**: Pieces move like standard chess, but on a '+' shaped board.
- **Pawns**: Move like Kings (1 step any direction) but capture diagonally.
- **Fog of War**: The host can enable Fog of War, hiding pieces that your pieces cannot "see".
- **Winning**: Capture the enemy King to eliminate a player. Last player standing wins.
