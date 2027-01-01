import db from '../config/MySQL.js';

const Quiz = {
    async createQuiz({userId, documentId, title, questions}) {
        const TIME_PER_QUESTION_SECONDS = 60;
        let duration_seconds = questions.length * TIME_PER_QUESTION_SECONDS;

        //A transaction needs one connection for all the queries
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            //Insert Quiz
            const [quizResult] = await connection.execute(
                `INSERT INTO quizzes (user_id, document_id, title, total_questions, num_points, duration_seconds)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                 [userId, documentId, title, questions.length, questions.length, duration_seconds]
            );

            const quizId = quizResult.insertId;

            //Insert Questions
            for (const q of questions) {
                const [questionResult] = await connection.execute(
                    `INSERT INTO questions (quiz_id, question, hints, correct_answer, explanation, difficulty, topic, num_points)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [quizId, q.question, q.hints, q.correctAnswer, q.explanation || null, 
                        q.difficulty || 'medium', q.topic || null, 1
                    ]
                );

                const questionId = questionResult.insertId;

                //Insert option into quiz
                for (const opt of q.options) {
                    await connection.execute(
                        `INSERT INTO options (question_id, option_text)
                        VALUES (?, ?)`,
                        [questionId, opt]
                    );
                }
            }

            //Everything was saved successfully
            await connection.commit();
            return quizId;

        } catch (error) {
            //Something failed, so cancel the whole quiz
            await connection.rollback();
            console.error("Fail to create the quiz due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    //Optional filters: search (quiz title, or its document's title / file name), status ('attempted' = completed,
    //'not_attempted' = not completed yet), startDate / endDate (the day the quiz was created, inclusive).
    async getAllQuizzes({userId, search, status, startDate, endDate}) {
        let query = `
            SELECT q.id, q.title, q.score, q.total_questions, q.completed_at, q.created_at, q.num_points,
            d.title AS document_title, d.file_name, q.duration_seconds
            FROM quizzes q
            JOIN documents d
                ON q.document_id = d.id
            WHERE q.user_id = ?`;
        const params = [userId];

        if (search && search.trim()) {
            const term = `%${search.trim()}%`;
            query += ` AND (q.title LIKE ? OR d.title LIKE ? OR d.file_name LIKE ?)`;
            params.push(term, term, term);
        }
        if (status === 'attempted') query += ` AND q.completed_at IS NOT NULL`;
        if (status === 'not_attempted') query += ` AND q.completed_at IS NULL`;
        if (startDate) { query += ` AND DATE(q.created_at) >= ?`; params.push(startDate); }
        if (endDate) { query += ` AND DATE(q.created_at) <= ?`; params.push(endDate); }

        const [quizzes] = await db.execute(`${query} ORDER BY q.created_at DESC`, params);

        return quizzes;
    },
    
    async getQuizById({quizId, userId}) {
        const [quiz] = await db.execute(
            `SELECT * FROM quizzes WHERE id = ?`,
            [quizId]
        );

        const [questions] = await db.execute(
            `SELECT * FROM questions WHERE quiz_id = ?`,
            [quizId]
        );

        for (let q of questions) {
            const [options] = await db.execute(
                `SELECT option_text FROM options WHERE question_id = ?`,
                [q.id]
            );
            q.options = options.map(o => o.option_text);
        }

        return {
            ...quiz[0],
            questions: questions.map(q => ({
                id: q.id,
                question: q.question,
                options: q.options,
                correct_answer: q.correct_answer,
                explanation: q.explanation,
                difficulty: q.difficulty,
                topic: q.topic,
                num_points: q.num_points,
                /*hints: q.hints*/
                has_hint: q.has_hint,
                has_protected: q.has_protected
            }))
        };
    },

    async getQuizHintByQuestionId({quizId, questionId, userId}) {
        const connection = await db.getConnection();

        try {
            const [questionHint] = await connection.execute(
                `
                SELECT qs.hints 
                FROM questions qs
                JOIN quizzes qz
                    ON qs.quiz_id = qz.id
                WHERE qz.user_id = ?
                AND qz.id = ? AND qs.id = ?
                `, [userId, quizId, questionId]
            );

            return questionHint[0];

        } catch (error) {
            console.error("Fail to get the hint of the particulat question at Quiz due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async setHintOnQuestion({quizId, questionId, userId}) {
        const connection = await db.getConnection();

        try {
            const [result] = await connection.execute(
                `
                UPDATE questions qs
                JOIN quizzes qz
                    ON qs.quiz_id = qz.id
                SET qs.has_hint = TRUE
                WHERE qz.user_id = ?
                AND qz.id = ? AND qs.id = ?
                `, [userId, quizId, questionId]
            );

            //Already hinted, or not this user's question
            if (result.affectedRows === 0) {
                return false;
            }

            await connection.execute(
                `
                UPDATE unlocked_features uf
                SET uf.num_unlock = uf.num_unlock - 1
                WHERE uf.specific_type = 'hint' AND uf.user_id = ? AND uf.num_unlock > 0
                `, [userId]
            );

            return true;

        } catch (error) {
            console.error("Fail to set the has hint on this particular question at Quiz due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async getShieldByQuestionId({ quizId, questionId, userId }) {
        const connection = db.getConnection();

        try {
            const [currentQuestionShield] = (await connection).execute(
                `
                SELECT qs.has_protected
                FROM questions qs
                JOIN quizzes qz
                    ON qs.quiz_id = qz.id
                WHERE qz.user_id = ?
                AND qz.id = ? AND qs.id = ?
                `, [userId, quizId, questionId]
            );

            return currentQuestionShield[0];

        } catch (error) {
            console.error("Fail to get the protective shield on this particular questions due to: " + error);
            throw error;

        } finally {
            (await connection).release();
        }
    },

    async setShieldOnQuestion({quizId, questionId, userId}) {
        const connection = await db.getConnection();

        try {
            const [result] = await connection.execute(
                `
                UPDATE questions qs
                JOIN quizzes qz
                    ON qs.quiz_id = qz.id
                SET has_protected = TRUE
                WHERE qz.user_id = ?
                AND qz.id = ? AND qs.id = ?
                `, [userId, quizId, questionId]
            );

            //Already have protected, or not this user's question
            if (result.affectedRows === 0) {
                return false;
            }

            await connection.execute(
                `
                UPDATE unlocked_features uf
                SET uf.num_unlock = uf.num_unlock - 1
                WHERE uf.specific_type = 'block' AND uf.user_id = ? AND uf.num_unlock > 0
                `, [userId]
            );

            return true;

        } catch (error) {
            console.error("Failed to apply shield on the particular question at Quiz due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async saveAnswer({quizId, questionId, selectedAnswer, isCorrect}) {
        await db.execute(
            `INSERT INTO user_answers (quiz_id, question_id, selected_answer, is_correct)
            VALUES (?, ?, ?, ?)`,
            [quizId, questionId, selectedAnswer, isCorrect]
        );
    },

    async countDocumentQuiz(documentId, userId) {
        const [rows] = await db.execute(`
            SELECT COUNT(*) AS total
            FROM quizzes
            WHERE document_id = ? AND user_id = ?`,
            [documentId, userId]
        );

        return rows[0].total;
    },

    async getQuizzesByDocument({userId, documentId}) {
        const [quizzes] = await db.execute(
            `
            SELECT q.id, q.title, q.score, q.total_questions, q.completed_at, q.created_at, q.num_points,
            d.title AS document_title, d.file_name, q.duration_seconds
            FROM quizzes q
            JOIN documents d
                ON q.document_id = d.id
            WHERE q.user_id = ?
            AND q.document_id = ?
            ORDER BY q.created_at DESC
            `,
            [userId, documentId]
        );

        //Get questions with options for each quiz
        for (const quiz of quizzes) {
            //Gret questions
            const [questions] = await db.execute(
                `
                SELECT *
                FROM questions 
                WHERE quiz_id = ?
                `, [quiz.id]
            );

            //Get options for every questions
            for (const question of questions) {
                const [options] = await db.execute(
                    `
                    SELECT option_text
                    FROM options
                    WHERE question_id = ?
                    `, [question.id]
                );

                question.options = options.map(o => o.option_text);
            }

            //Attach questions to quiz
            quiz.questions = questions.map(q => ({
                id: q.id,
                question: q.question,
                options: q.options,
                correctAnswer: q.correct_answer,
                explanation: q.explanation,
                difficulty: q.difficulty,
                topic: q.topic
            }));
        }

        return quizzes;
    },

    async submitQuiz({ quizId, score, completedAt }) {
        await db.execute(
            `
            UPDATE quizzes
            SET score = ?, completed_at = ?
            WHERE id = ?
            `,
            [score, completedAt, quizId]
        );

        return true;
    },

    //Replace the questions and reset the result. The transaction undoes everything if one step fails.
    async retryQuiz({ quizId, userId, questions, earnedPoints }) {
        const connection = await db.getConnection();

        try {
            await connection.beginTransaction();

            //Reset the result (only if the quiz is completed)
            const [quizResult] = await connection.execute(
                `
                UPDATE quizzes
                SET score = 0, completed_at = NULL, total_questions = ?, num_points = ?, duration_seconds = ?
                WHERE id = ? AND user_id = ? AND completed_at IS NOT NULL
                `,
                [questions.length, questions.length, questions.length * 60, quizId, userId]
            );

            //Use one Retry Quiz
            const [featureResult] = await connection.execute(
                `
                UPDATE unlocked_features
                SET num_unlock = num_unlock - 1
                WHERE user_id = ? AND feature_name = 'Retry Quiz' AND num_unlock > 0
                LIMIT 1
                `,
                [userId]
            );

            if (quizResult.affectedRows === 0 || featureResult.affectedRows === 0) {
                await connection.rollback();
                return false;
            }

            //Take back the points earned from the previous attempt
            await connection.execute(
                `
                UPDATE achievements
                SET total_points = GREATEST(total_points - ?, 0)
                WHERE user_id = ?
                `,
                [earnedPoints, userId]
            );

            //Delete the old answers, options and questions
            await connection.execute(`DELETE FROM user_answers WHERE quiz_id = ?`, [quizId]);
            await connection.execute(
                `
                DELETE opt
                FROM options opt
                JOIN questions q
                    ON opt.question_id = q.id
                WHERE q.quiz_id = ?
                `,
                [quizId]
            );
            await connection.execute(`DELETE FROM questions WHERE quiz_id = ?`, [quizId]);

            //Insert the new questions and options
            for (const q of questions) {
                const [questionResult] = await connection.execute(
                    `INSERT INTO questions (quiz_id, question, hints, correct_answer, explanation, difficulty, topic, num_points)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [quizId, q.question, q.hints, q.correctAnswer, q.explanation || null,
                        q.difficulty || 'medium', q.topic || null, 1
                    ]
                );

                for (const opt of q.options) {
                    await connection.execute(
                        `INSERT INTO options (question_id, option_text)
                        VALUES (?, ?)`,
                        [questionResult.insertId, opt]
                    );
                }
            }

            await connection.commit();
            return true;

        } catch (error) {
            await connection.rollback();
            console.error("Fail to retry the quiz due to: " + error);
            throw error;

        } finally {
            connection.release();
        }
    },

    async getQuizResults({ quizId, userId }) {
        //Get quiz
        const [quizzes] = await db.execute(
            `
            SELECT q.*, d.title as document_title
            FROM quizzes q
            JOIN documents d
                ON q.document_id = d.id
            WHERE q.id = ?
                AND q.user_id = ?
            LIMIT 1
            `,
            [quizId, userId]
        );

        if (quizzes.length === 0) {
            return null;
        }

        const quiz = quizzes[0];
        const [questions] = await db.execute(
            `
            SELECT * FROM questions
            WHERE quiz_id = ? 
            `,
            [quizId]
        );

        //Get options
        for (const question of questions) {
            const [options] = await db.execute(
                `
                SELECT option_text
                FROM options
                WHERE question_id = ?
                `,
                [question.id]
            );

            question.options = options.map(o => o.option_text);
        }

        //Build questions array
        quiz.questions = questions.map(q => ({
            id: q.id,
            question: q.question,
            options: q.options,
            correct_answer: q.correct_answer,
            explanation: q.explanation,
            topic: q.topic,
            num_points: q.num_points,
            has_protected: q.has_protected
        }));

        //Get user answers
        const [userAnswers] = await db.execute(
            `
             SELECT *
             FROM user_answers
             WHERE quiz_id = ?
            `, [quizId]
        );

        //Added user answers into the quiz list.
        quiz.user_answers = userAnswers;

        return quiz;
    },

    async deleteQuiz({quizId, userId}) {
        //Check the quiz if it exist
        const [quiz] = await db.execute(
            `
            SELECT * 
            FROM quizzes
            WHERE id = ?
            AND user_id = ?
            `,
            [quizId, userId]
        );

        if (quiz.length === 0) {
            return false;
        }

        //Delete user's answers
        await db.execute(
            `DELETE FROM user_answers
            WHERE quiz_id = ?`,
            [quizId]
        );

        //Delete options
        await db.execute(
            `
            DELETE opt
            FROM options opt
            JOIN questions q
                ON opt.question_id = q.id
            WHERE q.quiz_id = ?
            `,
            [quizId]
        );

        //Delete questions
        await db.execute(
            `
            DELETE FROM questions
            WHERE quiz_id = ?
            `,
            [quizId]
        );

        //Delte quiz
        await db.execute(
            `
            DELETE FROM quizzes
            WHERE id = ?
            `, [quizId]
        );

        return true;
    }
}

export default Quiz;