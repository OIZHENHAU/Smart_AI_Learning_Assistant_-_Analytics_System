//export const BASE_URL = 'http://localhost:5528';
export const BASE_URL = '';

export const API_PATHS = {
    AUTH: {
        REGISTER: "/api/auth/register",
        LOGIN: "/api/auth/login",
        GET_PROFILE: "/api/auth/profile",
        UPDATE_PROFILE: "/api/auth/profile",
        CHANGE_PASSWORD: "/api/auth/change-password",
        DELETE_ACCOUNT: "/api/auth/delete-account",
        ADMIN_GET_USERS: "/api/auth/admin/users",
        ADMIN_APPROVE_USER: (id) => `/api/auth/admin/users/${id}/approve`,
        ADMIN_DEACTIVATE_USER: (id) => `/api/auth/admin/users/${id}/deactivate`,
        ADMIN_DELETE_USER: (id) => `/api/auth/admin/users/${id}`,
        FORGOT_PASSWORD: "/api/auth/forgot-password",
        RESET_PASSWORD: (token) => `/api/auth/reset-password/${token}`
    },
    DOCUMENT: {
        UPLOAD: "/api/documents/upload",
        GET_ALL_DOCUMENT: "/api/documents/all-document",
        GET_DOCUMENT_BY_ID: (id) => `/api/documents/${id}`,
        DELETE_DOCUMENT: (id) => `/api/documents/${id}`,
        GET_ALL_DOCUMENT_TOPICS: "/api/documents/topics"
    },
    AI: {
        GENERATE_QUIZ: "/api/ai/generate-quiz",
        GENERATE_SUMMARY: "/api/ai/generate-summary",
        AI_CHAT: "/api/ai/ai-chat",
        EXPLAIN_CONCEPT: "/api/ai/explain-concept",
        GET_CHAT_HISTORY: (documentId) => `/api/ai/chat-history/${documentId}`,
        GENERATE_FLASHCARD: "/api/ai/generate-flashcard",
        GENERATE_FILL_IN_BLANK: "/api/ai/generate-fill-in-blank"
    },
    FILL_IN_BLANK: {
        GET_SETS_FOR_DOCUMENT: (documentId) => `/api/fill-in-blank/${documentId}`,
        GET_ALL_SETS: "/api/fill-in-blank/all-sets",
        GET_SET_BY_ID: (id) => `/api/fill-in-blank/set/${id}`,
        SUBMIT_SET: (id) => `/api/fill-in-blank/${id}/submit`,
        GET_SET_RESULT: (id) => `/api/fill-in-blank/${id}/results`,
        DELETE_SET: (id) => `/api/fill-in-blank/${id}`,
        GET_SET_HINT: (setId, questionId) => `/api/fill-in-blank/${setId}/hint/${questionId}`,
        SET_SET_HINT: (setId, questionId) => `/api/fill-in-blank/${setId}/set-hint/${questionId}`,
        GET_SET_SHIELD: (setId, questionId) => `/api/fill-in-blank/${setId}/shield/${questionId}`,
        SET_SET_SHIELD: (setId, questionId) => `/api/fill-in-blank/${setId}/set-shield/${questionId}`
    },
    QUIZZES: {
        GET_QUIZZES_FOR_DOCUMENT: (documentId) => `/api/quizzes/${documentId}`,
        GET_ALL_QUIZZES: "/api/quizzes/all-quizzes",
        GET_QUIZ_BY_ID: (id) => `/api/quizzes/quiz/${id}`,
        SUBMIT_QUIZ: (id) => `/api/quizzes/${id}/submit`,
        RETRY_QUIZ: (id) => `/api/quizzes/${id}/retry`,
        GET_QUIZ_RESULT: (id) => `/api/quizzes/${id}/results`,
        DELETE_QUIZ: (id) => `/api/quizzes/${id}`,
        GET_QUIZ_HINT: (quizId, questionId) => `/api/quizzes/${quizId}/hint/${questionId}`,
        SET_QUIZ_HINT: (quizId, questionId) => `/api/quizzes/${quizId}/set-hint/${questionId}`,
        GET_QUIZ_SHIELD: (quizId, questionId) => `/api/quizzes/${quizId}/shield/${questionId}`,
        SET_QUIZ_SHIELD: (quizId, questionId) => `/api/quizzes/${quizId}/set-shield/${questionId}`
    },
    PROGRESS: {
        GET_DASHBOARD: "/api/progress/dashboard",
        GET_START_SESSION: "/api/progress/session/start",
        GET_END_SESSION: (sessionId) => `/api/progress/session/${sessionId}/end`,
        GET_TOPIC_LIST: "/api/progress/topics",
        GET_SUB_TOPIC_HISTORY_DETAILS: `/api/progress/topics/detail`
    },
    SETTINGS: {
        GAMIFICATION: "/api/settings"
    },
    DASHBOARD: {
        GET_MAIN_DASHBOARD: "/api/dashboard/main-dashboard"
    },
    ACHIEVEMENT: {
        GET_ACHIEVEMENT_STATISTICS: "/api/achievements/achievement-page",
        GET_ALL_BADGES: "/api/achievements/all-badges",
        GET_ALL_UNLOCK_FEATURES: "/api/achievements/all-unlock-features",
        GET_ALL_DAILY_GOALS: "/api/achievements/all-daily-goals",
        POST_ALL_DAILY_GOALS: "/api/achievements/daily-goals",
        POST_ALL_BADGES: "/api/achievements/create-badges",
        POST_ALL_UNLOCK_FEATURES: "/api/achievements/create-unlock-features",
        REDEEM_UNLOCK_FEATURE: (id) => `/api/achievements/redeem-unlock-feature/${id}`,
        GET_HINT_FEATURE: "/api/achievements/get-hint-feature",
        GET_SHIELD_FEATURE: "/api/achievements/get-shield-feature",
        UPDATE_DAILY_GOALS_PROGRESS: "/api/achievements/update-daily-goals",
        GET_NEW_BADGES: "/api/achievements/new-badges",
        MARK_BADGES_NOTIFIED: "/api/achievements/badges-notified",
        CLAIM_DAILY_GOAL: (id) => `/api/achievements/claim-daily-goal/${id}`
    },
    CALENDAR_EVENTS: {
        GET_ALL_EVENTS: "/api/calendar-events",
        CREATE_EVENT: "/api/calendar-events",
        GET_EVENT_BY_ID: (id) => `/api/calendar-events/get/${id}`,
        UPDATE_EVENT: (id) => `/api/calendar-events/update/${id}`,
        DELETE_EVENT: (id) => `/api/calendar-events/delete/${id}`,
        SET_REMINDER: (id) => `/api/calendar-events/${id}/remind`,
        CANCEL_REMINDER: (id) => `/api/calendar-events/${id}/remind`
    },
    FLASHCARD: {
        GET_ALL_FLASHCARD: "/api/flashcards/all-flashcard",
        GET_FLASHCARD_BY_DOCUMENT: (documentId) => `/api/flashcards/${documentId}`,
        REVIEW_FLASHCARD: (cardId) => `/api/flashcards/${cardId}/review`,
        TOGGLE_STAR_ON_FLASHCARD: (cardId) => `/api/flashcards/${cardId}/star`,
        DELETE_FLASHCARD: (flashcardId) => `/api/flashcards/${flashcardId}`
    }
}