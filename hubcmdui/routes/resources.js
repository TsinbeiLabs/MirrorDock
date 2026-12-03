const express = require('express');
const { catalog } = require('../services/resourceGateway');
const router = express.Router();
router.get('/', (req, res) => res.json(catalog));
module.exports = router;
