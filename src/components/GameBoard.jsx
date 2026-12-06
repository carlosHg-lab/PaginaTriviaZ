// src/components/GameBoard.jsx
import "../styles/GameBoard.css";
import { useState, useEffect, useRef, useCallback } from 'react';
import { escucharPartida } from '../services/eventService';
import {
  obtenerPartida,
  obtenerPreguntaActual,
  responderPregunta,
  siguientePregunta,
  salirPartida,
  saltarTurno,
  expulsarJugador
} from '../services/partidaService';
import { jugadorSigueEnPartida } from '../services/partidaUtils';
import ConfirmDialog from './ConfirmDialog';

import GameHud from './GameBoardParts/GameHud';
import DeckProgress from './GameBoardParts/DeckProgress';
import QuestionCard from './GameBoardParts/QuestionCard';
import Scoreboard from './GameBoardParts/Scoreboard';

export default function GameBoard({
  partida,
  session,
  onUpdatePartida,
  onFinishMatch,
  onError,
  onKicked,
  onLeaveMatch,
  uiCache, // [FIX 2] ref guardado en App para conservar el estado visual
  onSaveUiCache
}) {
  // [FIX 2] Recupera lo que el jugador ya había hecho en esta pregunta si GameBoard se desmontó
  // (por ejemplo, al ir a Historial y volver). Solo se reutiliza si es la misma pregunta.
  const partidaId = partida?.id;
  const cachedUi = uiCache?.current?.[partidaId] ?? null;
  const initialQNum =
    typeof partida?.preguntaActual === 'number' && partida.preguntaActual >= 1
      ? partida.preguntaActual
      : 1;
  const cachedSameQ = cachedUi !== null && cachedUi.questionNum === initialQNum;
  const [questionData, setQuestionData] = useState(null);
  const [selectedOption, setSelectedOption] = useState(cachedSameQ ? cachedUi.selectedOption : null); // [FIX 2]
  const [answerResult, setAnswerResult] = useState(cachedSameQ ? cachedUi.answerResult : null); // [FIX 2]
  const [shownQNum, setShownQNum] = useState(cachedSameQ ? initialQNum : null); // [FIX 2] a qué pregunta pertenece lo mostrado
  const [answeredInCurrentQ, setAnsweredInCurrentQ] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  // Jugador que se está expulsando (deshabilita botones) y acción pendiente de confirmar: { tipo: 'leave' | 'kick', jugador }
  const [kickingId, setKickingId] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [cardAnimClass, setCardAnimClass] = useState('gameboard__card-flipper--enter');
  const [deckHistory, setDeckHistory] = useState(cachedUi?.deckHistory ?? {}); // [FIX 2]
  const [secondsLeft, setSecondsLeft] = useState(
    partida?.segundosRestantes ?? partida?.segundosPorPregunta ?? 20
  );
  // Refs estables para evitar re-ejecutar efectos y saturar el túnel
  const onUpdatePartidaRef = useRef(onUpdatePartida);
  const onFinishMatchRef = useRef(onFinishMatch);
  const onErrorRef = useRef(onError);
  const onKickedRef = useRef(onKicked);
  const onLeaveMatchRef = useRef(onLeaveMatch);
  const onSaveUiCacheRef = useRef(onSaveUiCache);
  useEffect(() => {
    onUpdatePartidaRef.current = onUpdatePartida;
    onFinishMatchRef.current = onFinishMatch;
    onErrorRef.current = onError;
    onKickedRef.current = onKicked;
    onLeaveMatchRef.current = onLeaveMatch;
    onSaveUiCacheRef.current = onSaveUiCache;
  }, [onUpdatePartida, onFinishMatch, onError, onKicked, onLeaveMatch, onSaveUiCache]);

  // Datos estables de la sesión y bandera para ignorar eventos mientras el jugador sale por su cuenta
  const jugadorIdRef = useRef(session?.jugadorId);
  const isLeavingRef = useRef(false);
  
  const lastQuestionNumRef = useRef(null);
  // Número inicial en un ref para no reconectar SSE cada vez que cambia la pregunta
  const initialQuestionNumRef = useRef(initialQNum);
  useEffect(() => {
    initialQuestionNumRef.current = initialQNum;
  }, [initialQNum]);
  // [FIX 6] Valor de respaldo para reiniciar el contador (en ref para no recrear fetchCurrentQuestion)
  const segundosPorPreguntaRef = useRef(partida?.segundosPorPregunta ?? 20);
  useEffect(() => {
    segundosPorPreguntaRef.current = partida?.segundosPorPregunta ?? 20;
  }, [partida?.segundosPorPregunta]);
  const lastVersionRef = useRef(partida?.version ?? -1);
  const isIndividual = partida?.tipo === 'INDIVIDUAL';
  const isTurnBased = partida?.modalidad === 'POR_TURNOS';
  const isHost = session?.jugadorId === partida?.anfitrionId;
  // El backend maneja preguntaActual en base 1 (1, 2, 3...)
  const totalQuestions = partida?.totalPreguntas || 1;
  const currentNum =
    typeof partida?.preguntaActual === 'number' && partida.preguntaActual >= 1
      ? partida.preguntaActual
      : 1;
  const currentZeroIdx = currentNum - 1;
  const displayNumber = Math.min(currentNum, totalQuestions);
  const remainingCards = Math.max(totalQuestions - displayNumber, 0);
  const fetchCurrentQuestion = useCallback(
    async (qNum) => {
      if (!partidaId) return;
      // [FIX 5] Marcar la pregunta como "en carga" ANTES del await, guardando el valor previo
      const prevNum = lastQuestionNumRef.current;
      lastQuestionNumRef.current = qNum;
      try {
        setCardAnimClass('gameboard__card-flipper--exit');
        const data = await obtenerPreguntaActual(partidaId);
        // [FIX 5] Si mientras esperábamos se pidió otra pregunta, esta respuesta ya es vieja: se descarta
        if (lastQuestionNumRef.current !== qNum) return;
        const qObj = data?.pregunta ? { ...data.pregunta, ...data } : data;
        setQuestionData(qObj);
        // [FIX 2] Solo se limpia la respuesta si NO es la misma pregunta que quedó guardada
        const cached = uiCache?.current?.[partidaId];
        if (cached?.questionNum !== qNum) {
          setSelectedOption(null);
          setAnswerResult(null);
        }
        setShownQNum(qNum); // [FIX 2]
        setAnsweredInCurrentQ(Array.isArray(data?.respondieron) ? data.respondieron : []);
        if (typeof data?.segundosRestantes === 'number') {
          setSecondsLeft(data.segundosRestantes);
        } else {
          // [FIX 6] Si el servidor no manda segundosRestantes, el contador arranca de nuevo
          setSecondsLeft(segundosPorPreguntaRef.current);
        }
        // [FIX 5] (aquí estaba "lastQuestionNumRef.current = qNum;", se movió antes del await)
        requestAnimationFrame(() => {
          setCardAnimClass('gameboard__card-flipper--enter');
        });
      } catch (error) {
        // [FIX 5] Si la carga falló, se restaura el valor previo para permitir reintentar
        if (lastQuestionNumRef.current === qNum) lastQuestionNumRef.current = prevNum;
        if (onErrorRef.current) onErrorRef.current(error);
      }
    },
    [partidaId, uiCache] // [FIX 2] uiCache es un ref estable, no provoca reconexiones
  );
  const applyPartidaState = useCallback(
    (nuevoEstado) => {
      if (!nuevoEstado) return;

      // Si el jugador está saliendo por su cuenta, se ignoran los eventos que llegan en ese instante
      if (isLeavingRef.current) return;

      // Si el anfitrión nos expulsó, aparecemos como inactivos (o ya no aparecemos) en la lista de jugadores
      if (!jugadorSigueEnPartida(nuevoEstado, jugadorIdRef.current)) {
        if (onKickedRef.current) onKickedRef.current();
        return;
      }

      lastVersionRef.current = nuevoEstado.version ?? lastVersionRef.current;
      if (onUpdatePartidaRef.current) onUpdatePartidaRef.current(nuevoEstado);
      if (typeof nuevoEstado.segundosRestantes === 'number') {
        setSecondsLeft(nuevoEstado.segundosRestantes);
      }
      if (Array.isArray(nuevoEstado.respondieron)) {
        setAnsweredInCurrentQ(nuevoEstado.respondieron);
      }
      if (nuevoEstado.estado === 'FINALIZADA') {
        const screenFx = document.getElementById('screen-fx');
        if (screenFx) screenFx.classList.remove('screen-fx-urgent');
        if (onFinishMatchRef.current) onFinishMatchRef.current();
        return;
      }
      const newNum =
        typeof nuevoEstado.preguntaActual === 'number' && nuevoEstado.preguntaActual >= 1
          ? nuevoEstado.preguntaActual
          : 1;
      const newZeroIdx = newNum - 1;
      if (nuevoEstado.preguntaCerrada) {
        setDeckHistory((prev) =>
          prev[newZeroIdx] ? prev : { ...prev, [newZeroIdx]: 'unanswered' }
        );
      }
      if (lastQuestionNumRef.current !== newNum) {
        fetchCurrentQuestion(newNum);
      }
    },
    [fetchCurrentQuestion]
  );
  // Carga inicial de pregunta + SSE solo en MULTIJUGADOR
  useEffect(() => {
    if (!partidaId) return;
    let active = true;
    // Se difiere la carga para no actualizar estado de forma síncrona dentro del efecto
    const initialQuestionTimer = setTimeout(() => {
      if (active && lastQuestionNumRef.current === null) {
        fetchCurrentQuestion(initialQuestionNumRef.current);
      }
    }, 0);
    if (isIndividual) {
      return () => {
        active = false;
        clearTimeout(initialQuestionTimer);
      };
    }
    const sse = escucharPartida(partidaId, (estadoSSE) => {
      if (active) applyPartidaState(estadoSSE);
    });
    const syncInterval = setInterval(async () => {
      try {
        const estadoActual = await obtenerPartida(partidaId);
        if (active && estadoActual && estadoActual.version !== lastVersionRef.current) {
          applyPartidaState(estadoActual);
        }
      } catch {
        // Ignorar errores transitorios del respaldo por polling
      }
    }, 2000);
    return () => {
      active = false;
      clearTimeout(initialQuestionTimer);
      sse.close();
      clearInterval(syncInterval);
    };
  }, [partidaId, isIndividual, fetchCurrentQuestion, applyPartidaState]);
  // Temporizador visual en el navegador (solo en multijugador)
  useEffect(() => {
    if (isIndividual || partida?.preguntaCerrada || partida?.estado === 'FINALIZADA') {
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isIndividual, partida?.preguntaCerrada, partida?.estado, currentNum]);
  // Efecto de tensión cuando quedan <= 5 segundos
  useEffect(() => {
    const screenFx = document.getElementById('screen-fx');
    if (!screenFx) return;
    if (!isIndividual && !partida?.preguntaCerrada && secondsLeft > 0 && secondsLeft <= 5) {
      screenFx.classList.add('screen-fx-urgent');
    } else {
      screenFx.classList.remove('screen-fx-urgent');
    }
  }, [isIndividual, partida?.preguntaCerrada, secondsLeft]);
  // [FIX 2] Guarda en App el estado visual de la partida para recuperarlo si GameBoard se vuelve a montar
  useEffect(() => {
    if (!partidaId || !onSaveUiCacheRef.current) return;
    onSaveUiCacheRef.current(partidaId, {
      questionNum: shownQNum,
      selectedOption,
      answerResult,
      deckHistory
    });
  }, [partidaId, shownQNum, selectedOption, answerResult, deckHistory]);
  if (!partida || !session) return null;
  const alreadyAnswered =
    selectedOption !== null || answeredInCurrentQ.includes(session.jugadorId);
  const isMyTurn = !isTurnBased || partida.turnoJugadorId === session.jugadorId;
  const isQuestionClosed = Boolean(partida.preguntaCerrada);
  // [FIX 6] Al llegar el contador a 0 (solo multijugador) se bloquean las opciones sin esperar al servidor
  const timeExpired = !isIndividual && secondsLeft <= 0;
  const optionsDisabled =
    submitting || alreadyAnswered || !isMyTurn || isQuestionClosed || timeExpired; // [FIX 6] + timeExpired
  const turnPlayerObj = (partida.jugadores || []).find(
    (j) => j.id === partida.turnoJugadorId
  );
  const correctOptionIndex =
    answerResult?.opcionCorrecta ??
    (isQuestionClosed ? partida.opcionCorrecta : null);
  const handleSelectOption = async (optionIndex) => {
    if (optionsDisabled) return;
    setSubmitting(true);
    setSelectedOption(optionIndex);
    try {
      const res = await responderPregunta(partida.id, optionIndex, session.token);
      setAnswerResult(res);
      setAnsweredInCurrentQ((prev) =>
        prev.includes(session.jugadorId) ? prev : [...prev, session.jugadorId]
      );
      setDeckHistory((prev) => ({
        ...prev,
        [currentZeroIdx]: res.correcta ? 'correct' : 'wrong'
      }));
      if (onUpdatePartidaRef.current) {
        onUpdatePartidaRef.current((prev) => {
          const updatedJugadores = Array.isArray(res.puntuaciones)
            ? res.puntuaciones.map((p) => ({
                ...p,
                id: p.id ?? p.jugadorId
              }))
            : prev.jugadores;
          return {
            ...prev,
            jugadores: updatedJugadores,
            preguntaCerrada: res.preguntaCerrada ?? prev.preguntaCerrada,
            opcionCorrecta: res.opcionCorrecta ?? prev.opcionCorrecta
          };
        });
      }
    } catch (error) {
      setSelectedOption(null);
      if (onErrorRef.current) onErrorRef.current(error);
    } finally {
      setSubmitting(false);
    }
  };
  const handleNextQuestion = async () => {
    if (advancing) return;
    setAdvancing(true);
    try {
      await siguientePregunta(partida.id, session.token);
      const estadoActualizado = await obtenerPartida(partida.id);
      applyPartidaState(estadoActualizado);
    } catch (error) {
      if (onErrorRef.current) onErrorRef.current(error);
    } finally {
      setAdvancing(false);
    }
  };

  // Saltar turno (solo anfitrión en POR_TURNOS): cierra la pregunta actual sin respuesta
  const handleSkipTurn = async () => {
    if (isSkipping) return;
    setIsSkipping(true);
    try {
      await saltarTurno(partida.id, session.token);
      const estadoActualizado = await obtenerPartida(partida.id);
      applyPartidaState(estadoActualizado);
    } catch (error) {
      if (onErrorRef.current) onErrorRef.current(error);
    } finally {
      setIsSkipping(false);
    }
  };

  // Salir y expulsar piden confirmación antes de llamar al servidor
  const handleLeaveClick = () => {
    if (isLeaving) return;
    setPendingAction({ tipo: 'leave' });
  };

  const handleKickClick = (jugador) => {
    if (kickingId !== null) return;
    setPendingAction({ tipo: 'kick', jugador });
  };

  const handleCancelAction = () => {
    if (!isLeaving && kickingId === null) setPendingAction(null);
  };

  const handleConfirmLeave = async () => {
    if (isLeaving) return;
    isLeavingRef.current = true;
    setIsLeaving(true);
    try {
      await salirPartida(partida.id, session.token);
    } catch {
      // Si el servidor ya no nos reconoce (partida cerrada o expulsión), igual se sale localmente
    }
    const screenFx = document.getElementById('screen-fx');
    if (screenFx) screenFx.classList.remove('screen-fx-urgent');
    if (onLeaveMatchRef.current) onLeaveMatchRef.current();
  };

  const handleConfirmKick = async () => {
    const objetivo = pendingAction?.jugador;
    if (!objetivo || kickingId !== null) return;
    setKickingId(objetivo.id);
    try {
      await expulsarJugador(partida.id, objetivo.id, session.token);
      const estadoActualizado = await obtenerPartida(partida.id);
      applyPartidaState(estadoActualizado);
    } catch (error) {
      if (onErrorRef.current) onErrorRef.current(error);
    } finally {
      setKickingId(null);
      setPendingAction(null);
    }
  };

  const handleConfirmAction = () => {
    if (pendingAction?.tipo === 'leave') handleConfirmLeave();
    else handleConfirmKick();
  };
  const optionsList = questionData?.options || questionData?.opciones || [];
  const questionText =
    questionData?.question || questionData?.texto || 'Cargando pregunta...';
  const categoryText =
    questionData?.category || questionData?.categoria || 'General';
  const maxSeconds = partida.segundosPorPregunta || 20;
  const timePercentage = isIndividual
    ? 100
    : Math.max(0, Math.min(100, (secondsLeft / maxSeconds) * 100));
  // El anfitrión en POR_TURNOS siempre ve los botones "Saltar turno" y "Siguiente Pregunta"
  const showTurnHostControls = !isIndividual && isTurnBased && isHost;
  const showFeedbackPanel =
    answerResult !== null ||
    isQuestionClosed ||
    (isTurnBased && !isMyTurn) ||
    showTurnHostControls;
  const canAdvanceManually =
    (isIndividual && (answerResult !== null || isQuestionClosed)) ||
    (!isIndividual && isHost && isQuestionClosed);

  // Solo el anfitrión puede saltar el turno, en POR_TURNOS y mientras la pregunta sigue abierta
  const canSkipTurn = !isIndividual && isTurnBased && isHost && !isQuestionClosed;

  // Textos del diálogo de confirmación (salir o expulsar)
  const isKickDialog = pendingAction?.tipo === 'kick';
  const dialogTitle = isKickDialog ? 'Expulsar jugador' : 'Salir de la partida';
  let dialogMessage;
  if (isKickDialog) {
    dialogMessage = `¿Seguro que quieres expulsar a ${pendingAction?.jugador?.nombre ?? 'este jugador'} de la partida?`;
  } else if (isIndividual) {
    dialogMessage = 'Si sales, la partida individual se eliminará y no se guardarán tus resultados.';
  } else {
    dialogMessage = `Si sales no podrás volver a entrar. Tus puntos quedarán en la clasificación final.${
      isHost ? ' El rol de anfitrión pasará a otro jugador.' : ''
    }`;
  }
  return (
    <section
      id="view-gameboard"
      className="gameboard"
      aria-labelledby="gameboard-question-text"
    >
      <GameHud
        displayNumber={displayNumber}
        totalQuestions={totalQuestions}
        isMyTurn={isMyTurn}
        isTurnBased={isTurnBased}
        isIndividual={isIndividual}
        partida={partida}
        session={session}
        turnPlayerObj={turnPlayerObj}
        secondsLeft={secondsLeft}
        timePercentage={timePercentage}
      />
      <div className="gameboard__layout">
        <article className="gameboard__stage">
          <DeckProgress
            totalQuestions={totalQuestions}
            deckHistory={deckHistory}
            currentZeroIdx={currentZeroIdx}
            remainingCards={remainingCards}
          />
          <QuestionCard
            cardAnimClass={cardAnimClass}
            categoryText={categoryText}
            questionText={questionText}
            isQuestionClosed={isQuestionClosed}
            optionsList={optionsList}
            correctOptionIndex={correctOptionIndex}
            selectedOption={selectedOption}
            answerResult={answerResult}
            optionsDisabled={optionsDisabled}
            handleSelectOption={handleSelectOption}
            showFeedbackPanel={showFeedbackPanel}
            isMyTurn={isMyTurn}
            turnPlayerObj={turnPlayerObj}
            isIndividual={isIndividual}
            showTurnHostControls={showTurnHostControls}
            handleSkipTurn={handleSkipTurn}
            isSkipping={isSkipping}
            isLeaving={isLeaving}
            canSkipTurn={canSkipTurn}
            handleNextQuestion={handleNextQuestion}
            advancing={advancing}
            canAdvanceManually={canAdvanceManually}
            displayNumber={displayNumber}
            totalQuestions={totalQuestions}
          />
        </article>
        <Scoreboard
          partida={partida}
          session={session}
          answeredInCurrentQ={answeredInCurrentQ}
          isIndividual={isIndividual}
          isHost={isHost}
          kickingId={kickingId}
          isLeaving={isLeaving}
          handleKickClick={handleKickClick}
          handleLeaveClick={handleLeaveClick}
        />
      </div>
      <ConfirmDialog
        open={pendingAction !== null}
        title={dialogTitle}
        message={dialogMessage}
        confirmLabel={isKickDialog ? 'Expulsar' : 'Salir'}
        loading={isLeaving || kickingId !== null}
        onConfirm={handleConfirmAction}
        onCancel={handleCancelAction}
      />
    </section>
  );
}