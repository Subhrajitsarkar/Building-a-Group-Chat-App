# Group Chat Application

This is a real-time group chat app built using Node.js, Express, Socket.IO, MySQL, and Sequelize. It supports user authentication, group chats, admin controls, chat history, and file sharing through AWS S3.

## Features

- User signup and login with JWT authentication
- Create groups and add or remove members
- Admin controls for managing users
- Real-time messaging using Socket.IO
- Group chat history
- File upload and sharing with AWS S3

## Built with

Node.js, Express, MySQL, Sequelize, Socket.IO, HTML, CSS, JavaScript, JWT, and AWS S3.

## Run locally

1. Install Node.js and MySQL, then create a database named `chat`.
2. Add your database credentials in `utils/database.js` if needed.
3. Copy `.env.example` to `.env` and add your JWT secret and AWS credentials.
4. Run `npm install`, then `npm start`.
5. Open `http://localhost:3000`.
