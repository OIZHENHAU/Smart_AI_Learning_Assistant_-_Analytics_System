import { Flame, BookOpen, Target, Compass, MessageSquare, Star, Award, RotateCcw } from 'lucide-react';

//The key is what gets saved in the database (goal_icon). Keep it the same as GOAL_ICON in backend/models/Setting.js.
export const GOAL_ICONS = {
    flame: Flame,
    book: BookOpen,
    target: Target,
    compass: Compass,
    message: MessageSquare,
    star: Star,
    award: Award,
    rotate: RotateCcw
};
