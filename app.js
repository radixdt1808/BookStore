'use strict';

const path = require('path');
const express = require('express');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const { AppError } = require('./utils/AppError');

const app = express();
app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, 'uploads/')));

app.use('/api', routes);

app.use((req, res, next) => {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
});

app.use(errorHandler);

module.exports = app;
