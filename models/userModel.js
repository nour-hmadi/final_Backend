import mongoose from "mongoose";
const { Schema } = mongoose;
const userSchema = new Schema(
  {
    
    first_name: {
      type: String,
      required: [true, "Please add your first name"],
    },
    last_name: {
      type: String,
      required: [true, "Please add your last name"],
    },
    isTeacher:{
      type: Boolean,
      required: [true, "please specify if you're a teacher or a student"],
    },
    email: {
      type: String,
      required: [true, "Please add your email"],
      unique: true,
    },
    password: {
      type: String,
      required: [true, "Please add a password"],
    },
    phone_number: {
      type: Number,
      required: [true, "please add your phone number"],
    },
    file_number: {
      type: Number,
      required: [true, "Please add your file number"],
      unique: true,
    },
    isAdmin: {
      type: Boolean,
      default: "false",
      
    },
    isActive: {
      type: Boolean,
      default: 1,
    },

    description: {
      type: String,
    },
    title: {
      type: String,
    },
    website: {   // a teacher's own page, shown on their profile
      type: String,
    },

    image: {
      public_id: {
        type: String,
      },
      url: {
        type: String,
      },
    },

  },
  {
    
    timestamps: true,
    // Never send the password hash in any API response
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        return ret;
      },
    },
  }
);

const User = mongoose.model("User", userSchema);

export default User;
