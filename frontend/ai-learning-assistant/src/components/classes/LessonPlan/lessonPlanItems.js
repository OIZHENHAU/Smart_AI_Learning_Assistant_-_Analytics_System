import { Video, ListChecks, Notebook } from 'lucide-react';

//The three kinds of class content a lesson plan can link to.
export const ITEM_TYPES = [
    { value: 'video', label: 'Video', icon: Video },
    { value: 'problem_set', label: 'Problem Set', icon: ListChecks },
    { value: 'document', label: 'Document', icon: Notebook }
];

export const getItemType = (value) => ITEM_TYPES.find((t) => t.value === value) || ITEM_TYPES[0];

//Where clicking an item takes you. (The problem set page sends a student on to the attempt page by itself.)
export const itemPath = (classId, item) => {
    if (item.type === 'video') return `/classes/${classId}/video/${item.id}`;
    if (item.type === 'problem_set') return `/classes/${classId}/problem-sets/${item.id}`;
    return `/classes/${classId}/documents/${item.id}`;
};
