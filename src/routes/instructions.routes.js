const express = require("express");
const instructionsController = require("../controllers/instructions.controller");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router
  .route("/")
  .get(requireWhatsAppConnected, instructionsController.getInstructions)
  .post(requireWhatsAppConnected, instructionsController.createInstructions)
  .put(requireWhatsAppConnected, instructionsController.updateInstructions)
  .delete(requireWhatsAppConnected, instructionsController.deleteInstructions);

module.exports = router;
