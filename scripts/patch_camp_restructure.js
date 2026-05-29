const fs = require('fs');
const path = 'src/app/(tabs)/camp.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Add currentQuestionIndex state
const stateTarget = `  // Relational Database Course Data
  const [playerLoading, setPlayerLoading] = React.useState(false);
  const [playerChapters, setPlayerChapters] = React.useState<any[]>([]);`;

const stateReplacement = `  // Relational Database Course Data
  const [playerLoading, setPlayerLoading] = React.useState(false);
  const [playerChapters, setPlayerChapters] = React.useState<any[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = React.useState(0);`;

if (content.includes(stateTarget)) {
  content = content.replace(stateTarget, stateReplacement);
  console.log("Successfully added currentQuestionIndex state!");
} else {
  console.error("Could not find stateTarget in camp.tsx");
}

// 2. Add refetchTrophies to loadCoursePlayerContent mapping to return quizzes array
const mappingTarget = `      // Map to nested structure (parsing JSON options strings)
      const mapped = data.map((ch: any) => {
        const sortedSubtopics = Array.isArray(ch.subtopics) ? ch.subtopics : [];
        const subtopicsWithQuizzes = sortedSubtopics.map((sub: any) => {
          const quiz = Array.isArray(sub.quizzes) ? sub.quizzes[0] : sub.quizzes;
          return {
            id: sub.id,
            title: sub.title,
            content: sub.content,
            completed: sub.completed,
            quiz: quiz ? {
              question: quiz.question,
              options: JSON.parse(quiz.options),
              correctIndex: quiz.correct_index ?? quiz.correctIndex,
              explanation: quiz.explanation,
            } : null
          };
        });
        return {
          id: ch.id,
          title: ch.title,
          subtopics: subtopicsWithQuizzes
        };
      });`;

const mappingReplacement = `      // Map to nested structure (parsing JSON options strings)
      const mapped = data.map((ch: any) => {
        const sortedSubtopics = Array.isArray(ch.subtopics) ? ch.subtopics : [];
        const subtopicsWithQuizzes = sortedSubtopics.map((sub: any) => {
          const rawQuizzes = Array.isArray(sub.quizzes) ? sub.quizzes : (sub.quizzes ? [sub.quizzes] : []);
          const parsedQuizzes = rawQuizzes.map((q: any) => ({
            id: q.id,
            question: q.question,
            options: JSON.parse(q.options),
            correctIndex: q.correct_index ?? q.correctIndex,
            explanation: q.explanation,
          }));
          return {
            id: sub.id,
            title: sub.title,
            content: sub.content,
            completed: sub.completed,
            quizzes: parsedQuizzes,
            quiz: parsedQuizzes[0] || null
          };
        });
        return {
          id: ch.id,
          title: ch.title,
          subtopics: subtopicsWithQuizzes
        };
      });`;

if (content.includes(mappingTarget)) {
  content = content.replace(mappingTarget, mappingReplacement);
  console.log("Successfully updated loadCoursePlayerContent mapping to fetch quizzes array!");
} else {
  console.error("Could not find mappingTarget in camp.tsx");
}

// 3. Reset state on modal open
const modalOpenTarget = `  // Load course details when modal opens
  React.useEffect(() => {
    if (playerModalVisible) {
      loadCoursePlayerContent();
    }
  }, [playerModalVisible, activeCourse, loadCoursePlayerContent]);`;

const modalOpenReplacement = `  // Load course details when modal opens
  React.useEffect(() => {
    if (playerModalVisible) {
      loadCoursePlayerContent();
      setQuizState("idle");
      setSelectedOptionIndex(null);
      setCurrentQuestionIndex(0);
    }
  }, [playerModalVisible, activeCourse, loadCoursePlayerContent]);`;

if (content.includes(modalOpenTarget)) {
  content = content.replace(modalOpenTarget, modalOpenReplacement);
  console.log("Successfully added state reset on modal open!");
} else {
  console.error("Could not find modalOpenTarget in camp.tsx");
}

// 4. Update handleSubmitQuiz
const handleSubmitTarget = `  const handleSubmitQuiz = async () => {
    if (!currentSubtopic?.quiz || selectedOptionIndex === null || !dbUser || !activeCourse) return;

    const isCorrect = selectedOptionIndex === currentSubtopic.quiz.correctIndex;
    if (isCorrect) {
      setQuizState("correct");
      await updateUserStats(20, 5);
      showToast("Milestone Complete! +20 XP, +5 Gems!", "reward");
      
      try {
        const result = await checkAndRewardAchievements(
          dbUser.id,
          "COMPLETE_QUIZ",
          {
            courseTitle: activeCourse.title,
            subtopicTitle: currentSubtopic.title,
            isCorrect: true,
          },
          updateUserStats
        );
        await refetchTrophies();
        handleRewardResults(result);
      } catch (err) {
        console.error("Error checking achievements after quiz completion:", err);
      }
    } else {
      setQuizState("incorrect");
      showToast("Incorrect Answer. Try again!", "warning");
    }
  };`;

const handleSubmitReplacement = `  const handleSubmitQuiz = async () => {
    const quizzesList = currentSubtopic?.quizzes || [];
    const currentQuiz = quizzesList[currentQuestionIndex] || currentSubtopic?.quiz;
    if (!currentQuiz || selectedOptionIndex === null || !dbUser || !activeCourse) return;

    const isCorrect = selectedOptionIndex === currentQuiz.correctIndex;
    if (isCorrect) {
      setQuizState("correct");
      await updateUserStats(20, 5);
      showToast("Question Complete! +20 XP, +5 Gems!", "reward");
      
      const isLastQuestion = currentQuestionIndex >= quizzesList.length - 1;
      if (isLastQuestion) {
        try {
          const result = await checkAndRewardAchievements(
            dbUser.id,
            "COMPLETE_QUIZ",
            {
              courseTitle: activeCourse.title,
              subtopicTitle: currentSubtopic.title,
              isCorrect: true,
            },
            updateUserStats
          );
          await refetchTrophies();
          handleRewardResults(result);
        } catch (err) {
          console.error("Error checking achievements after quiz completion:", err);
        }
      }
    } else {
      setQuizState("incorrect");
      showToast("Incorrect Answer. Try again!", "warning");
    }
  };`;

if (content.includes(handleSubmitTarget)) {
  content = content.replace(handleSubmitTarget, handleSubmitReplacement);
  console.log("Successfully updated handleSubmitQuiz!");
} else {
  console.error("Could not find handleSubmitTarget in camp.tsx");
}

// 5. Update handleAdvanceLesson
const advanceTarget = `    if (error) {
      console.error("Error updating course progress:", error);
    } else {
      console.log("Successfully advanced custom course progress.");
      await refetchCourses();
      // Reload updated completion statuses from relational tables
      await loadCoursePlayerContent();
      
      try {
        const result = await checkAndRewardAchievements(
          dbUser.id,
          "COMPLETE_LESSON",
          {
            courseTitle: activeCourse.title,
            subtopicTitle: currentSubtopic.title,
          },
          updateUserStats
        );
        await refetchTrophies();
        handleRewardResults(result);
      } catch (err) {
        console.error("Error checking achievements after lesson completion:", err);
      }
    }

    setQuizState("idle");
    setSelectedOptionIndex(null);
    setActivePlayerTab("lesson");`;

const advanceReplacement = `    if (error) {
      console.error("Error updating course progress:", error);
    } else {
      console.log("Successfully advanced custom course progress.");
      await refetchCourses();
      // Reload updated completion statuses from relational tables
      await loadCoursePlayerContent();
      
      try {
        const result = await checkAndRewardAchievements(
          dbUser.id,
          "COMPLETE_LESSON",
          {
            courseTitle: activeCourse.title,
            subtopicTitle: currentSubtopic.title,
          },
          updateUserStats
        );
        await refetchTrophies();
        handleRewardResults(result);
      } catch (err) {
        console.error("Error checking achievements after lesson completion:", err);
      }
    }

    setQuizState("idle");
    setSelectedOptionIndex(null);
    setCurrentQuestionIndex(0);
    setActivePlayerTab("lesson");`;

if (content.includes(advanceTarget)) {
  content = content.replace(advanceTarget, advanceReplacement);
  console.log("Successfully updated handleAdvanceLesson!");
} else {
  console.error("Could not find advanceTarget in camp.tsx");
}

// 6. Update handleRetryQuiz and add handleNextQuestion
const retryTarget = `  const handleRetryQuiz = () => {
    setQuizState("taking");
    setSelectedOptionIndex(null);
  };`;

const retryReplacement = `  const handleNextQuestion = () => {
    setCurrentQuestionIndex((prev) => prev + 1);
    setSelectedOptionIndex(null);
    setQuizState("taking");
  };

  const handleRetryQuiz = () => {
    setQuizState("taking");
    setSelectedOptionIndex(null);
    setCurrentQuestionIndex(0);
  };`;

if (content.includes(retryTarget)) {
  content = content.replace(retryTarget, retryReplacement);
  console.log("Successfully added handleNextQuestion and updated handleRetryQuiz!");
} else {
  console.error("Could not find retryTarget in camp.tsx");
}

// 7. Update Map tab absoluteIndex logic
const mapTarget = `                     {chapter.subtopics.map((sub: any, subIndex: number) => {
                       const absoluteIndex = chIndex * 5 + subIndex;
                       const isCompleted = absoluteIndex < currentSubtopicIndex;`;

const mapReplacement = `                     {chapter.subtopics.map((sub: any, subIndex: number) => {
                       const absoluteIndex = flatSubtopics.findIndex((fs) => fs.id === sub.id);
                       const isCompleted = absoluteIndex < currentSubtopicIndex;`;

if (content.includes(mapTarget)) {
  content = content.replace(mapTarget, mapReplacement);
  console.log("Successfully updated Map tab absoluteIndex logic!");
} else {
  console.error("Could not find mapTarget in camp.tsx");
}

// 8. Update UI rendering blocks in camp.tsx
// Locate the render block starting from line 1365 or so
// We will look for the exact rendering string
const renderTarget = `                    {/* Show content if not taking quiz, or correct/incorrect results */}
                    {quizState === "idle" && (
                      <View>
                        <View style={styles.lessonContentCard}>
                          <Text style={styles.lessonContentText}>{currentSubtopic.content}</Text>
                        </View>
                        <TouchableOpacity
                          style={styles.lessonActionBtn}
                          activeOpacity={0.8}
                          onPress={() => setQuizState("taking")}
                        >
                          <Sparkles size={16} color="#ffffff" style={{ marginRight: 6 }} />
                          <Text style={styles.lessonActionBtnText}>Slay the Quiz</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "taking" && currentSubtopic.quiz && (
                      <View style={styles.quizCard}>
                        <Text style={styles.quizQuestion}>{currentSubtopic.quiz.question}</Text>
                        <View style={styles.quizOptionsList}>
                          {currentSubtopic.quiz.options.map((option: string, optIndex: number) => (
                            <TouchableOpacity
                              key={optIndex}
                              style={[
                                styles.quizOptionBtn,
                                selectedOptionIndex === optIndex && styles.quizOptionBtnSelected,
                              ]}
                              onPress={() => handleOptionSelect(optIndex)}
                            >
                              <Text
                                style={[
                                  styles.quizOptionText,
                                  selectedOptionIndex === optIndex && styles.quizOptionTextSelected,
                                ]}
                              >
                                {option}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.quizSubmitBtn,
                            selectedOptionIndex === null && styles.quizSubmitBtnDisabled,
                          ]}
                          disabled={selectedOptionIndex === null}
                          onPress={handleSubmitQuiz}
                        >
                          <Text style={styles.quizSubmitBtnText}>Submit Answer</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "correct" && currentSubtopic.quiz && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardCorrect]}>
                          <Text style={styles.resultTitleCorrect}>VICTORY!</Text>
                          <Text style={styles.resultExplanation}>{currentSubtopic.quiz.explanation}</Text>

                          <View style={styles.rewardSummaryRow}>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={styles.rewardSummaryText}>+20 XP</Text>
                            </View>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={[styles.rewardSummaryText, styles.rewardSummaryTextGems]}>+5 Gems</Text>
                            </View>
                          </View>
                        </View>

                        <TouchableOpacity
                          style={styles.lessonActionBtn}
                          activeOpacity={0.8}
                          onPress={handleAdvanceLesson}
                        >
                          <Text style={styles.lessonActionBtnText}>Advance to Next Milestone</Text>
                          <ChevronRight size={16} color="#ffffff" />
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "incorrect" && currentSubtopic.quiz && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardIncorrect]}>
                          <Text style={styles.resultTitleIncorrect}>DEFEAT!</Text>
                          <Text style={styles.resultExplanation}>
                            Incorrect answer Cadet. Review the core concepts and try again:{"\\n\\n"}
                            {currentSubtopic.quiz.explanation}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#f43f5e" }]}
                          activeOpacity={0.8}
                          onPress={handleRetryQuiz}
                        >
                          <Text style={styles.lessonActionBtnText}>Retry Quiz</Text>
                        </TouchableOpacity>
                      </View>
                    )}`;

const renderReplacement = `                    {/* Show content if not taking quiz, or correct/incorrect results */}
                    {quizState === "idle" && (
                      <View>
                        <View style={styles.lessonContentCard}>
                          <Text style={styles.lessonContentText}>{currentSubtopic.content}</Text>
                        </View>
                        {currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 ? (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={() => setQuizState("taking")}
                          >
                            <Sparkles size={16} color="#ffffff" style={{ marginRight: 6 }} />
                            <Text style={styles.lessonActionBtnText}>Slay the Quiz</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleAdvanceLesson}
                          >
                            <Text style={styles.lessonActionBtnText}>Complete Milestone</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {quizState === "taking" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View style={styles.quizCard}>
                        <Text style={styles.quizQuestion}>
                          {\`Question \${currentQuestionIndex + 1} of \${currentSubtopic.quizzes.length}:\\n\\n\` + 
                           currentSubtopic.quizzes[currentQuestionIndex].question}
                        </Text>
                        <View style={styles.quizOptionsList}>
                          {currentSubtopic.quizzes[currentQuestionIndex].options.map((option: string, optIndex: number) => (
                            <TouchableOpacity
                              key={optIndex}
                              style={[
                                styles.quizOptionBtn,
                                selectedOptionIndex === optIndex && styles.quizOptionBtnSelected,
                              ]}
                              onPress={() => handleOptionSelect(optIndex)}
                            >
                              <Text
                                style={[
                                  styles.quizOptionText,
                                  selectedOptionIndex === optIndex && styles.quizOptionTextSelected,
                                ]}
                              >
                                {option}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>

                        <TouchableOpacity
                          style={[
                            styles.quizSubmitBtn,
                            selectedOptionIndex === null && styles.quizSubmitBtnDisabled,
                          ]}
                          disabled={selectedOptionIndex === null}
                          onPress={handleSubmitQuiz}
                        >
                          <Text style={styles.quizSubmitBtnText}>Submit Answer</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {quizState === "correct" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardCorrect]}>
                          <Text style={styles.resultTitleCorrect}>VICTORY!</Text>
                          <Text style={styles.resultExplanation}>
                            {currentSubtopic.quizzes[currentQuestionIndex]?.explanation || currentSubtopic.quiz?.explanation}
                          </Text>

                          <View style={styles.rewardSummaryRow}>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={styles.rewardSummaryText}>+20 XP</Text>
                            </View>
                            <View style={styles.rewardSummaryBadge}>
                              <Text style={[styles.rewardSummaryText, styles.rewardSummaryTextGems]}>+5 Gems</Text>
                            </View>
                          </View>
                        </View>

                        {currentQuestionIndex < currentSubtopic.quizzes.length - 1 ? (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleNextQuestion}
                          >
                            <Text style={styles.lessonActionBtnText}>Next Question</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            style={styles.lessonActionBtn}
                            activeOpacity={0.8}
                            onPress={handleAdvanceLesson}
                          >
                            <Text style={styles.lessonActionBtnText}>Advance to Next Milestone</Text>
                            <ChevronRight size={16} color="#ffffff" style={{ marginLeft: 6 }} />
                          </TouchableOpacity>
                        )}
                      </View>
                    )}

                    {quizState === "incorrect" && currentSubtopic.quizzes && currentSubtopic.quizzes.length > 0 && (
                      <View>
                        <View style={[styles.resultCard, styles.resultCardIncorrect]}>
                          <Text style={styles.resultTitleIncorrect}>DEFEAT!</Text>
                          <Text style={styles.resultExplanation}>
                            Incorrect answer Cadet. Review the concepts and try again:{"\\n\\n"}
                            {currentSubtopic.quizzes[currentQuestionIndex]?.explanation || currentSubtopic.quiz?.explanation}
                          </Text>
                        </View>

                        <TouchableOpacity
                          style={[styles.lessonActionBtn, { backgroundColor: "#f43f5e" }]}
                          activeOpacity={0.8}
                          onPress={handleRetryQuiz}
                        >
                          <Text style={styles.lessonActionBtnText}>Retry Quiz</Text>
                        </TouchableOpacity>
                      </View>
                    )}`;

if (content.includes(renderTarget)) {
  content = content.replace(renderTarget, renderReplacement);
  console.log("Successfully updated UI rendering blocks!");
} else {
  // Try matching with standard single newlines or normalized spaces if needed
  console.error("Could not find renderTarget in camp.tsx");
}

fs.writeFileSync(path, content, 'utf8');
console.log("Done patching camp.tsx!");
