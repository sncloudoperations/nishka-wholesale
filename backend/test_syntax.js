try {
    const controller = require('./controllers/accessIntegrationController');
    console.log('Controller loaded successfully');
} catch (e) {
    console.error('Syntax Error:', e.message);
}
