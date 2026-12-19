const chatService = require("../services/chat.service");

const getChats = async (req, res) => {
  try {
    const chats = await chatService.getChats();
    return res.status(200).json({
      success: true,
      message: "Chats fetched successfully",
      count: chats.length,
      chats,
    });
  } catch (error) {
    console.error("Failed to fetch WhatsApp chats:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch chats",
    });
  }
};

module.exports = { getChats };
