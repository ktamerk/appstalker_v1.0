import express from 'express';
import { handleRouteError } from '../lib/serviceError';
import { validateRequest } from '../middleware/validate';
import { loginUser, registerUser } from '../services/authService';
import { loginSchema, registerSchema } from '../validation/auth';

const router = express.Router();

router.post('/register', validateRequest({ body: registerSchema }), async (req, res) => {
  try {
    const result = await registerUser(req.body);
    res.status(201).json(result);
  } catch (error) {
    return handleRouteError(res, error, 'Registration error', 'Registration failed');
  }
});

router.post('/login', validateRequest({ body: loginSchema }), async (req, res) => {
  try {
    const result = await loginUser(req.body);
    res.json(result);
  } catch (error) {
    return handleRouteError(res, error, 'Login error', 'Login failed');
  }
});

export default router;
