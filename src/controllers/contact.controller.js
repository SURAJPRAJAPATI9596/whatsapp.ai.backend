const contactService = require("../services/contact.service");

const getContacts = async (req, res) => {
  try {
    const contacts = await contactService.getContacts(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Contacts fetched successfully",
      count: contacts.length,
      contacts,
    });
  } catch (error) {
    console.error("Failed to fetch WhatsApp contacts:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch contacts",
    });
  }
};

module.exports = { getContacts };
