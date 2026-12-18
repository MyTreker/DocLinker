import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Layers,
  HelpCircle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Award
} from 'lucide-react';
import type { FileItem } from '../types';
import { generateFlashcardsFromNote } from '../utils/markdownUtils';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface FlashcardItem {
  id: string;
  question: string;
  answer: string;
  explanation?: string;
}

interface QuizQuestionItem {
  id: string;
  question: string;
  options: string[];
  correctAnswerIndex: number;
  explanation: string;
}

function generateLocalQuizAndFlashcards(noteTitle: string, content: string): {
  flashcards: FlashcardItem[];
  quizQuestions: QuizQuestionItem[];
} {
  const basicCards = generateFlashcardsFromNote(noteTitle, content);
  const flashcards: FlashcardItem[] = basicCards.map((c, idx) => ({
    id: `fc_local_${idx}_${Date.now()}`,
    question: c.question,
    answer: c.answer,
    explanation: `Extracted directly from ${noteTitle}`
  }));

  const quizQuestions: QuizQuestionItem[] = [];
  const lines = content.split('\n').filter(l => l.trim().length > 0);
  const keywords: string[] = [];
  lines.forEach(line => {
    const words = line.replace(/[^a-zA-Z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 4);
    keywords.push(...words);
  });
  const uniqueKeywords = Array.from(new Set(keywords));

  flashcards.slice(0, 5).forEach((fc, idx) => {
    const distractors = uniqueKeywords
      .filter(k => !fc.answer.toLowerCase().includes(k.toLowerCase()))
      .slice(idx * 3, idx * 3 + 3);

    while (distractors.length < 3) {
      distractors.push(`Alternative concept ${distractors.length + 1}`);
    }

    const options = [fc.answer.substring(0, 80), ...distractors.map(d => `Related: ${d}`)];
    const targetCorrectOption = options[0];
    options.sort(() => Math.random() - 0.5);
    const correctIdx = options.indexOf(targetCorrectOption);

    quizQuestions.push({
      id: `q_local_${idx}_${Date.now()}`,
      question: fc.question,
      options,
      correctAnswerIndex: correctIdx >= 0 ? correctIdx : 0,
      explanation: `Correct answer: "${targetCorrectOption}" based on note section.`
    });
  });

  return { flashcards, quizQuestions };
}

interface FlashcardsModalProps {
  file: FileItem;
  onClose: () => void;
}

export const FlashcardsModal: React.FC<FlashcardsModalProps> = React.memo(({ file, onClose }) => {
  const [activeTab, setActiveTab] = useState<'flashcards' | 'quiz'>('flashcards');

  // Initial state generated synchronously from note content
  const [quizData] = useState(() =>
    generateLocalQuizAndFlashcards(file.name, file.content || '')
  );

  // Flashcards mode state
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [reviewedCount, setReviewedCount] = useState<number>(0);

  // Quiz mode state
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState<number>(0);
  const [isQuizCompleted, setIsQuizCompleted] = useState<boolean>(false);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});

  const cards = quizData.flashcards;
  const questions = quizData.quizQuestions;

  const currentCard: FlashcardItem | undefined = cards[cardIndex];
  const currentQuestion: QuizQuestionItem | undefined = questions[quizIndex];

  const handleNextCard = useCallback(() => {
    setIsFlipped(false);
    setReviewedCount(prev => prev + 1);
    setCardIndex(prev => (prev < cards.length - 1 ? prev + 1 : 0));
  }, [cards.length]);

  // Keyboard navigation for flashcards
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeTab === 'flashcards') {
        if (e.code === 'Space') {
          e.preventDefault();
          setIsFlipped(prev => !prev);
        } else if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
          handleNextCard();
        }
      }
      if (e.code === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab, handleNextCard, onClose]);

  const handleOptionSelect = useCallback((optionIdx: number) => {
    if (selectedOption !== null || !currentQuestion) return; // Prevent changing after selection
    setSelectedOption(optionIdx);
    setUserAnswers(prev => ({ ...prev, [quizIndex]: optionIdx }));

    if (optionIdx === currentQuestion.correctAnswerIndex) {
      setScore(prev => prev + 1);
    }
  }, [selectedOption, currentQuestion, quizIndex]);

  const handleNextQuizQuestion = useCallback(() => {
    if (quizIndex < questions.length - 1) {
      setQuizIndex(prev => prev + 1);
      setSelectedOption(userAnswers[quizIndex + 1] ?? null);
    } else {
      setIsQuizCompleted(true);
    }
  }, [quizIndex, questions.length, userAnswers]);

  const handleRestartQuiz = useCallback(() => {
    setQuizIndex(0);
    setSelectedOption(null);
    setScore(0);
    setIsQuizCompleted(false);
    setUserAnswers({});
  }, []);

  const modalRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap({
    isOpen: true,
    containerRef: modalRef,
    onClose,
  });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        ref={modalRef}
        className="modal-content"
        style={{
          maxWidth: 680,
          padding: 24,
          background: '#0f172a',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: 12,
          boxShadow: '0 20px 50px rgba(0,0,0,0.6)'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
              Study & Active Recall Studio
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Note: {file.name}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-icon" style={{ width: 32, height: 32 }} onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Dual Tab Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'rgba(255, 255, 255, 0.04)',
            padding: 4,
            borderRadius: 8,
            marginBottom: 20,
            border: '1px solid rgba(255, 255, 255, 0.08)'
          }}
        >
          <button
            onClick={() => setActiveTab('flashcards')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 6,
              border: 'none',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: activeTab === 'flashcards' ? 'var(--primary, #6366f1)' : 'transparent',
              color: activeTab === 'flashcards' ? '#ffffff' : 'var(--text-muted)'
            }}
          >
            <Layers size={14} />
            <span>Flip Flashcards ({cards.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('quiz')}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '8px 14px',
              borderRadius: 6,
              border: 'none',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: activeTab === 'quiz' ? 'var(--primary, #6366f1)' : 'transparent',
              color: activeTab === 'quiz' ? '#ffffff' : 'var(--text-muted)'
            }}
          >
            <HelpCircle size={14} />
            <span>Interactive Quiz ({questions.length})</span>
          </button>
        </div>

        {/* TAB 1: FLIP FLASHCARDS MODE */}
        {activeTab === 'flashcards' && (
          cards.length > 0 ? (
            <div>
              {/* 3D Flip Flashcard */}
              <div className="flashcard-wrapper" onClick={() => setIsFlipped(!isFlipped)}>
                <div className={`flashcard-inner ${isFlipped ? 'flipped' : ''}`}>
                  {/* Front (Question) */}
                  <div className="flashcard-front">
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--primary)', marginBottom: 12 }}>
                      Question (Click or Space to Flip)
                    </span>
                    <p style={{ fontSize: '1.15rem', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.5 }}>
                      {currentCard?.question}
                    </p>
                  </div>

                  {/* Back (Answer) */}
                  <div className="flashcard-back">
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--accent-emerald)', marginBottom: 12 }}>
                      Answer & Explanation
                    </span>
                    <p style={{ fontSize: '1rem', color: 'var(--text-main)', lineHeight: 1.6 }}>
                      {currentCard?.answer}
                    </p>
                    {currentCard?.explanation && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 8, fontStyle: 'italic' }}>
                        💡 {currentCard.explanation}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Difficulty Controls */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 24 }}>
                <button
                  className="tool-btn"
                  style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', padding: '8px 20px', borderRadius: 'var(--radius-md)', fontWeight: 700 }}
                  onClick={handleNextCard}
                >
                  1 · Hard
                </button>
                <button
                  className="tool-btn"
                  style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--accent-amber)', padding: '8px 20px', borderRadius: 'var(--radius-md)', fontWeight: 700 }}
                  onClick={handleNextCard}
                >
                  2 · Good
                </button>
                <button
                  className="tool-btn"
                  style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-emerald)', padding: '8px 20px', borderRadius: 'var(--radius-md)', fontWeight: 700 }}
                  onClick={handleNextCard}
                >
                  3 · Easy
                </button>
              </div>

              {/* Footer Meter */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <span>Card {cardIndex + 1} of {cards.length}</span>
                <span>Total Reviewed: {reviewedCount}</span>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
              <p>No flashcards generated yet. Click "AI Generate Quiz" above!</p>
            </div>
          )
        )}

        {/* TAB 2: INTERACTIVE TEST QUIZ MODE */}
        {activeTab === 'quiz' && (
          questions.length > 0 ? (
            !isQuizCompleted && currentQuestion ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Progress Header */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  <span>Question {quizIndex + 1} of {questions.length}</span>
                  <span style={{ fontWeight: 700, color: 'var(--primary)' }}>Score: {score} / {questions.length}</span>
                </div>

                {/* Question Box */}
                <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 10, padding: 18 }}>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.5, margin: 0 }}>
                    {currentQuestion.question}
                  </h4>
                </div>

                {/* 4 Choice Options */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = selectedOption === idx;
                    const isCorrect = idx === currentQuestion.correctAnswerIndex;
                    const hasAnswered = selectedOption !== null;

                    let bg = 'rgba(255, 255, 255, 0.04)';
                    let border = '1px solid rgba(255, 255, 255, 0.1)';
                    let color = '#e2e8f0';

                    if (hasAnswered) {
                      if (isCorrect) {
                        bg = 'rgba(16, 185, 129, 0.2)';
                        border = '1px solid #10b981';
                        color = '#34d399';
                      } else if (isSelected) {
                        bg = 'rgba(239, 68, 68, 0.2)';
                        border = '1px solid #ef4444';
                        color = '#fca5a5';
                      }
                    }

                    const optionLetters = ['A', 'B', 'C', 'D'];

                    return (
                      <button
                        key={idx}
                        onClick={() => handleOptionSelect(idx)}
                        disabled={hasAnswered}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 12,
                          padding: '12px 16px',
                          borderRadius: 8,
                          background: bg,
                          border,
                          color,
                          fontSize: '0.9rem',
                          fontWeight: 600,
                          textAlign: 'left',
                          cursor: hasAnswered ? 'default' : 'pointer',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            background: 'rgba(255, 255, 255, 0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            flexShrink: 0
                          }}
                        >
                          {optionLetters[idx]}
                        </span>
                        <span style={{ flex: 1 }}>{opt}</span>
                        {hasAnswered && isCorrect && <CheckCircle2 size={18} style={{ color: '#34d399' }} />}
                        {hasAnswered && isSelected && !isCorrect && <XCircle size={18} style={{ color: '#fca5a5' }} />}
                      </button>
                    );
                  })}
                </div>

                {/* Explanation Card */}
                {selectedOption !== null && (
                  <div
                    style={{
                      background: 'rgba(99, 102, 241, 0.1)',
                      border: '1px solid rgba(99, 102, 241, 0.25)',
                      borderRadius: 8,
                      padding: 14,
                      marginTop: 4
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, textTransform: 'uppercase', color: '#818cf8', marginBottom: 4 }}>
                      {selectedOption === currentQuestion.correctAnswerIndex ? 'Correct!' : 'Explanation'}
                    </div>
                    <p style={{ fontSize: '0.88rem', color: '#e2e8f0', margin: 0, lineHeight: 1.5 }}>
                      {currentQuestion.explanation}
                    </p>
                  </div>
                )}

                {/* Navigation Button */}
                {selectedOption !== null && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                    <button
                      className="quick-action-foot-btn primary"
                      style={{ padding: '8px 20px', fontSize: '0.88rem' }}
                      onClick={handleNextQuizQuestion}
                    >
                      <span>{quizIndex < questions.length - 1 ? 'Next Question →' : 'Complete Quiz & View Score'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Quiz Summary Screen */
              <div style={{ textAlign: 'center', padding: '30px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'rgba(99, 102, 241, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#818cf8' }}>
                  <Award size={32} />
                </div>

                <h4 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#f8fafc', margin: 0 }}>
                  Quiz Completed!
                </h4>

                <p style={{ fontSize: '1rem', color: 'var(--text-muted)', margin: 0 }}>
                  You scored <strong style={{ color: '#34d399' }}>{score}</strong> out of <strong>{questions.length}</strong> ({Math.round((score / questions.length) * 100)}%)
                </p>

                <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                  <button className="quick-action-foot-btn primary" onClick={handleRestartQuiz}>
                    <RotateCcw size={14} />
                    <span>Retake Quiz</span>
                  </button>
                </div>
              </div>
            )
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-muted)' }}>
              <p>No quiz questions available for this note.</p>
            </div>
          )
        )}
      </div>
    </div>
  );
});

FlashcardsModal.displayName = 'FlashcardsModal';


