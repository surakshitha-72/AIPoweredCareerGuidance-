import '../frontend/css/style.css';

const authScript = document.createElement('script');
authScript.type = 'module';
authScript.src = '/js/auth.js';
document.body.appendChild(authScript);
