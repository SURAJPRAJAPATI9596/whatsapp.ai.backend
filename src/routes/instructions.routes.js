const express = require("express");
const instructionsController = require("../controllers/instructions.controller");
const { requireAuth } = require("../middlewares/auth.middleware");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router
  .route("/")
  .all(requireAuth)
  .get(requireWhatsAppConnected, instructionsController.getInstructions)
  .post(requireWhatsAppConnected, instructionsController.createInstructions)
  .put(requireWhatsAppConnected, instructionsController.updateInstructions)
  .delete(requireWhatsAppConnected, instructionsController.deleteInstructions);

module.exports = router;
