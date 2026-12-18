import { authPort, dataPort } from './container';

/**
 * Fachada de autenticación del Frontend.
 * Desacopla `AuthContext.jsx` y `Login.jsx` del proveedor de identidad subyacente.
 */
export const getAuthSession = () => authPort.getSession();

export const subscribeToAuthChanges = (callback) => authPort.onAuthStateChange(callback);

export const signInAdmin = (email, password, captchaToken) =>
  authPort.signInWithPassword(email, password, captchaToken);

export const signUpAdmin = (email, password, captchaToken) =>
  authPort.signUp(email, password, captchaToken);

export const signOutAdmin = () => authPort.signOut();

export const resendConfirmationEmail = (email, captchaToken) =>
  authPort.resendConfirmation(email, captchaToken);

export const sendPasswordResetEmail = (email, captchaToken) =>
  authPort.resetPasswordForEmail(email, captchaToken);

export const updateAccountPassword = (newPassword) =>
  authPort.updatePassword(newPassword);

export const checkAdminPermissionsByEmail = (email) =>
  dataPort.findAdminUserByEmail(email);
