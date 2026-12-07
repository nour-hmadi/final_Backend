import jwt from "jsonwebtoken";
import User from "../models/userModel.js";

// For public pages that show more to some people: if the request carries a valid token
// from an active account, req.user is that account; otherwise the visitor stays anonymous.
// Unlike `protect`, it never refuses the request.
const identify = async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    try {
      const { user_id } = jwt.verify(header.slice(7), process.env.JWT_SECRET);
      const user = await User.findById(user_id).select("-password");
      if (user && user.isActive !== false) req.user = user;
    } catch {
      // an expired or wrong token: carry on as a visitor
    }
  }
  next();
};

export default identify;
