const dbConfig = require('../config/db');
const Scenario = require('../models/Scenario');

exports.saveScenario = async (req, res) => {
  const { name, description, modifications, summary } = req.body;
  const userId = req.userId; // Provided by auth middleware

  if (!name || !modifications || !summary) {
    return res.status(400).json({ message: 'Name, modifications, and summary are required' });
  }

  try {
    if (dbConfig.isMongo()) {
      // MongoDB
      const scenario = new Scenario({
        user: userId,
        name,
        description,
        modifications,
        summary
      });
      await scenario.save();
      return res.status(201).json(scenario);
    } else {
      // Local JSON DB
      const db = dbConfig.getLocalDb();
      const newScenario = {
        _id: 'scenario_' + Date.now(),
        user: userId,
        name,
        description,
        modifications,
        summary,
        createdAt: new Date()
      };
      db.scenarios.push(newScenario);
      dbConfig.saveLocalDb(db);
      return res.status(201).json(newScenario);
    }
  } catch (error) {
    console.error('Error saving scenario:', error);
    res.status(500).json({ message: 'Server error saving scenario' });
  }
};

exports.getScenarios = async (req, res) => {
  const userId = req.userId;

  try {
    if (dbConfig.isMongo()) {
      // MongoDB
      const scenarios = await Scenario.find({ user: userId }).sort({ createdAt: -1 });
      return res.status(200).json(scenarios);
    } else {
      // Local JSON DB
      const db = dbConfig.getLocalDb();
      const scenarios = db.scenarios
        .filter(s => s.user === userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return res.status(200).json(scenarios);
    }
  } catch (error) {
    console.error('Error getting scenarios:', error);
    res.status(500).json({ message: 'Server error retrieving scenarios' });
  }
};

exports.deleteScenario = async (req, res) => {
  const userId = req.userId;
  const scenarioId = req.params.id;

  try {
    if (dbConfig.isMongo()) {
      // MongoDB
      const result = await Scenario.findOneAndDelete({ _id: scenarioId, user: userId });
      if (!result) {
        return res.status(404).json({ message: 'Scenario not found or unauthorized' });
      }
      return res.status(200).json({ message: 'Scenario deleted successfully' });
    } else {
      // Local JSON DB
      const db = dbConfig.getLocalDb();
      const index = db.scenarios.findIndex(s => s._id === scenarioId && s.user === userId);
      if (index === -1) {
        return res.status(404).json({ message: 'Scenario not found or unauthorized' });
      }
      db.scenarios.splice(index, 1);
      dbConfig.saveLocalDb(db);
      return res.status(200).json({ message: 'Scenario deleted successfully' });
    }
  } catch (error) {
    console.error('Error deleting scenario:', error);
    res.status(500).json({ message: 'Server error deleting scenario' });
  }
};
