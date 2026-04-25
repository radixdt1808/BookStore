BookStore

You need Node.js and MySQL installed.

Create an empty MySQL database with the same name you will put in DB_NAME (the example uses bookstore). Or turn on the auto create database option in .env as described in .env.example so the app can create that catalog for you.

Copy .env.example to .env and edit .env with your MySQL login and the other values in that file.

In this project folder run:

npm install

Then start the app:

npm run dev

The server listens on the PORT value in .env (5555 if you did not change it).
