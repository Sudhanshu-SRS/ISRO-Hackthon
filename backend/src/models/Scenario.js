const mongoose = require('mongoose');

const ScenarioSchema = new mongoose.Schema({
  user: {
    type: String, // String representation so it works for both MongoDB ObjectIds and local mock IDs
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  modifications: [
    {
      cell_id: { type: String, required: true },
      type: { type: String, required: true }
    }
  ],
  summary: {
    total_cells_modified: Number,
    avg_lst_reduction: Number,
    max_lst_reduction: Number,
    avg_heat_index_reduction: Number,
    max_heat_index_reduction: Number,
    city_avg_lst_old: Number,
    city_avg_lst_new: Number,
    city_avg_hi_old: Number,
    city_avg_hi_new: Number
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Scenario', ScenarioSchema);
