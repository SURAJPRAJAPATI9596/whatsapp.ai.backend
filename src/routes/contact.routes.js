const express = require("express");
const contactController = require("../controllers/contact.controller");
const requireWhatsAppConnected = require("../middlewares/whatsapp.middleware");

const router = express.Router();

router.get("/", requireWhatsAppConnected, contactController.getContacts);

module.exports = router;
