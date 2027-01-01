import Quiz from '../models/Quiz.js';
import Achievement from '../models/Achievement.js';
import Badge from '../models/Badge.js';
import User from '../models/User.js';
import Document from '../models/Document.js';
import { generateQuiz } from '../utils/GeminiService.js';

export const calculateQuizScore = (correctCount, totalQuestions) => {
    let score = 0;

    if (totalQuestions > 0) {
        score = Math.round((correctCount / totalQuestions) * 100);
    }

    return { score, earnedPoints: correctCount };
}

//Get all quiz from the document GET /api/quizzes/:documentId
export const getQuizzesByDocument = async (req, res, next) => {
    try {
        const { documentId } = req.params;

        if (!documentId) {
            return res.status(400).json({
                success: false,
                error: "Fail to get all quizzes from the document. Please provude a valid document ID.",
                statusCode: 400
            });
        }

        const quizzes = await Quiz.getQuizzesByDocument(
            {
                userId: req.user.id,
                documentId
            }
        );

        res.status(200).json({
            success: true,
            count: quizzes.length,
            data: quizzes,
            message: "Quizzes from the particular document are retrieved successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get all quiz based on the document due to: " + error);
        next(error);

    }
};

//GET get all quizzes based on the user id GET /api/quizzes/all-quizzes
export const getAllQuizzes = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { search, status, startDate, endDate } = req.query; //the search bar's filters, all optional
        const quizzes = await Quiz.getAllQuizzes({ userId, search, status, startDate, endDate });

        res.status(200).json({
            success: true,
            count: quizzes.length,
            data: quizzes,
            message: "All quizzes for the user are retrieved successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get all quizzes for the user due to: " + error);
        next(error);
    }
}

//Get quiz based on ID GET /api/quizzes/quiz/:quizId
export const getQuizById = async (req, res, next) => {
    try {
        const { quizId } = req.params;

        if (!quizId) {
            return res.status(400).json({
                success: false,
                error: "Fail to retrieve the quiz by id. Please provide a valid quiz Id.",
                statusCode: 400
            });
        }

        const quiz = await Quiz.getQuizById({ quizId });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: "No such quiz was found.",
                statusCode: 404
            });
        }

        res.status(200).json({
            success: true,
            data: quiz,
            message: "Quiz retrieved successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get the quiz base on it's id due to: " + error);
        next(error);
    }
};

//GET quizzes hint by question id GET /api/quizzes/:quizId/hint/:questionId
export const getQuizHintByQuestionId = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { quizId, questionId } = req.params;
        
        if (!quizId || !questionId) {
            return res.status(400).json({
                success: false,
                error: "Please provide the valid quiz or question ID.",
                statusCode: 400
            });
        }

        const hint = await Quiz.getQuizHintByQuestionId({ quizId, questionId, userId });

        if (!hint) {
            return res.status(404).json({
                success: false,
                error: "No hint was provided or not found from the particular question.",
                statusCode: 404
            });
        }

        res.status(200).json({
            success: true,
            data: hint,
            message: "Quiz hint was retreived successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get the quiz hint based on the question id at the controller due to: " + error);
        next(error);
    }
};

//GET quiz shield by question id GET /api/quizzes/:quizId/shield/:questionId
export const getShieldByQuestionId = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { quizId, questionId } = req.params;

        if (!quizId || !questionId) {
            return res.status(400).json({
                success: false,
                error: "Please provide a valid quiz or question ID.",
                statusCode: 400
            });
        }

        const shield = await Quiz.getShieldByQuestionId({ quizId, questionId, userId });
        
        if (!shield) {
            return res.status(404).json({
                success: false,
                error: "No shield was provded or not found from the particualr questions.",
                statusCode: 404
            });
        }

        res.status(200).json({
            success: true,
            data: shield,
            message: "Protective shield was retrieved successfully.",
            statsuCode: 200
        });

    } catch (error) {
        console.error("Fail to get the quiz shield bassed on the question id at the controller due to: " + error);
        next(error);
    }
}

//POST Set hint in the particular question POST /api/quizzes/:quizId/set-hint/:questionId
export const setHintOnQuestion = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { quizId, questionId } = req.params;

        if (!quizId || !questionId) {
            return res.status(400).json({
                success: false,
                message: "Please a valid quiz or question ID.",
                statusCode: 400
            });
        }

        await Quiz.setHintOnQuestion({ quizId, questionId, userId });

        res.status(200).json({
            success: true,
            data: true,
            message: "The hint was set up successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to set the hint on the particular question at the controller due to: " + error);
        next(error);
    }
}

//POST Set shield on the particular question POST /api/quizzes/:quizId/set-shield/:questionId
export const setShieldOnQuestion = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const { quizId, questionId } = req.params;

        if (!quizId || !questionId) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid quiz or question id.",
                statusCode: 400
            });
        }

        await Quiz.setShieldOnQuestion({ quizId, questionId, userId });

        res.status(200).json({
            success: true,
            data: true,
            message: "Shield was set up successfully.",
            statsuCode: 200
        });

    } catch (error) {
        console.error("Fail to set the shield on the particular question due to: " + error);
        next(error);
    }
}

//Submit quiz answer POST /api/quizzes/:quizId/submit
export const submitQuiz = async (req, res, next) => {
    try {
        const { answers } = req.body;
        const { quizId } = req.params;
        const userId = req.user.id;

        if (!Array.isArray(answers)) {
            return res.status(400).json({
                success: false,
                error: "Please provide answers array.",
                statusCode: 400
            });
        }

        //Get quiz
        const quiz = await Quiz.getQuizById({ quizId, userId: req.user.id });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: "Quiz not found!",
                statusCode: 404
            });
        }

        //Check if the quiz has already completed
        if (quiz.completed_at) {
            return res.status(400).json({
                success: false,
                error: "Quiz already completed.",
                statusCode: 400
            });
        }

        let correctCount = 0;
        let shieldedWrong = 0; //wrong answers protected by a Score Shield
        const userAnswers = [];

        for (const answer of answers) {
            const { questionId, selectedAnswer } = answer;
            const question = quiz.questions.find(q => q.id === questionId);

            if (question) {
                const isCorrect = (selectedAnswer === question.correct_answer);

                if (isCorrect) {
                    correctCount += 1;

                } else if (question.has_protected) {
                    shieldedWrong += 1;
                }

                await Quiz.saveAnswer({ quizId, questionId: question.id, selectedAnswer, isCorrect });
                userAnswers.push({ questionId, selectedAnswer, isCorrect, answeredAt: new Date() });
            }
        }

        // const score = Math.round(
        //     (correctCount / quiz.total_questions) * 100
        // );

        //Overall points
        //let totalEarnPoints = correctCount;

        //A shielded wrong answer is not counted, so it does not lower the score
        const { score, earnedPoints: totalEarnPoints } = calculateQuizScore(correctCount, quiz.total_questions - shieldedWrong);

        //Update quiz result
        await Quiz.submitQuiz({
            quizId,
            score,
            completedAt: new Date()
        });

        //Update the achievement points
        await Achievement.updateEarnPoints({
            userId,
            earnPoints: totalEarnPoints
        });

        //Upsdate the daily goals progress for completed quiz and earn points
        await Achievement.updateDailyGoalProgress({ userId, eventType: 'quiz', amount: 1 });
        await Achievement.updateDailyGoalProgress({ userId, eventType: 'point', amount: totalEarnPoints });
        await Badge.updateBadgeProgress(userId);

        res.status(200).json({
            success: true,
            data: {
                quizId,
                score,
                correctCount,
                totalQuestions: quiz.total_questions,
                percentage: score,
                total_earn_points: totalEarnPoints,
                userAnswers
            },
            message: "Quiz submitted successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to submit the quiz answer due to: " + error);
        next(error);
    }
};

//Retry the quiz with new questions POST /api/quizzes/:quizId/retry
export const retryQuiz = async (req, res, next) => {
    try {
        const { quizId } = req.params;
        const userId = req.user.id;
        const quiz = await Quiz.getQuizResults({ quizId, userId });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: "Quiz not found.",
                statusCode: 404
            });
        }

        if (!quiz.completed_at) {
            return res.status(400).json({
                success: false,
                error: "Please complete the quiz before retrying.",
                statusCode: 400
            });
        }

        //Check the Retry Quiz before calling the AI
        const features = await Achievement.displayAllUnlockFeatures(userId);
        const retryFeature = features.find(f => f.feature_name === 'Retry Quiz');

        if (!retryFeature || retryFeature.num_unlock <= 0) {
            return res.status(400).json({
                success: false,
                error: "You have no Retry Quiz left.",
                statusCode: 400
            });
        }

        const document = await Document.getParticularDocument(quiz.document_id);

        if (!document) {
            return res.status(404).json({
                success: false,
                error: "Document not found.",
                statusCode: 404
            });
        }

        const totalQuestions = quiz.questions.length;
        const oldQuestions = quiz.questions.map(q => q.question);
        const MAX_TRIES = 5;
        let questions = [];

        for (let i = 0; i < MAX_TRIES && questions.length < totalQuestions; i++) {
            const missing = totalQuestions - questions.length;
            const usedQuestions = [...oldQuestions, ...questions.map(q => q.question)];
            const newQuestions = await generateQuiz(document.extracted_text, missing, document.language || 'en', usedQuestions);

            questions.push(...newQuestions);
        }

        questions = questions.slice(0, totalQuestions);

        if (questions.length < totalQuestions) {
            return res.status(500).json({
                success: false,
                error: `AI could only create ${questions.length} of ${totalQuestions} new questions. Please try again.`,
                statusCode: 500
            });
        }

        const earnedPoints = quiz.user_answers.filter(a => a.is_correct).length;
        const retried = await Quiz.retryQuiz({ quizId, userId, questions, earnedPoints });

        if (!retried) {
            return res.status(400).json({
                success: false,
                error: "The quiz could not be retried.",
                statusCode: 400
            });
        }

        res.status(200).json({
            success: true,
            data: { quizId },
            message: "New quiz is ready.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to retry the quiz due to: " + error);
        next(error);
    }
};

//Get the quiz result based on it's id GET /api/quizzes/:quizId/result
export const getQuizResult = async (req, res, next) => {
    try {
        const { quizId } = req.params;

        const quiz = await Quiz.getQuizResults({
            quizId,
            userId: req.user.id
        });

        if (!quiz) {
            return res.status(404).json({
                success: false,
                error: "The particular quiz was not found.",
                statusCode: 404
            });
        }

        //Build the details results
        const detailedResults = quiz.questions.map(question => {
            const userAnswer = quiz.user_answers.find(
                a => a.question_id === question.id
            );

            return {
                questionId: question.id,
                question: question.question,
                options: question.options,
                correctAnswer: question.correct_answer,
                selectedAnswer: userAnswer?.selected_answer || null,
                isCorrect: userAnswer?.is_correct || false,
                explanation: question.explanation,
                topic: question.topic,
                hasProtected: question.has_protected
            };
        });

        res.status(200).json({
            success: true,
            data: {
                quiz: {
                    id: quiz.id,
                    title: quiz.title,
                    documentTitle: quiz.document_title,
                    score: quiz.score,
                    totalQuestions: quiz.total_questions,
                    completedAt: quiz.completed_at
                },
                results: detailedResults
            },
            message: "The qyuiz result retrieved successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to get the quiz result due to: " + error);
        next(error);
    }

};

//Delte quiz based on id DELETE /api/quizzes/:quizId
export const deleteQuiz = async (req, res, next) => {
    try {
        const { quizId } = req.params;

        if (!quizId) {
            res.status(404).json({
                success: false,
                error: "Please provide a valid quiz ID.",
                statusCode: 404
            });
        }

        const deleted = await Quiz.deleteQuiz({
            quizId,
            userId: req.user.id
        });
        
        if (!deleted) {
            return res.status(404).json({
                success: false,
                error: "The quiz that want to delete was not found.",
                ststusCode: 404
            });
        }

        res.status(200).json({
            success: true,
            message: "The quiz was deleted successfully.",
            statusCode: 200
        });

    } catch (error) {
        console.error("Fail to delete the qyiz based on id due to: " + error);
        next(error);
    }
}