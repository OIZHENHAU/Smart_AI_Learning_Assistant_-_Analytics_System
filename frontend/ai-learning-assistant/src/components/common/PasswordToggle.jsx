import React from "react";
import { Eye, EyeOff } from "lucide-react";

//Eye button to show or hide the password
const PasswordToggle = ({ visible, onToggle, className = "" }) => (
    <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? "Hide password" : "Show password"}
        className={`text-slate-400 hover:text-purple-500 transition-colors ${className}`}
    >
        {visible ? <Eye className="w-5 h-5"/> : <EyeOff className="w-5 h-5"/>}
    </button>
);

export default PasswordToggle;