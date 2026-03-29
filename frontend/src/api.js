// /frontend/src/api.js
import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:3000/api',
    withCredentials: true // CRITICAL: This tells the browser to send our secure httpOnly cookie!
});

export default api;