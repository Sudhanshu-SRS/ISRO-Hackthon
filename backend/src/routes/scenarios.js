const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const scenarioController = require('../controllers/scenarioController');

router.post('/', auth, scenarioController.saveScenario);
router.get('/', auth, scenarioController.getScenarios);
router.delete('/:id', auth, scenarioController.deleteScenario);

module.exports = router;
