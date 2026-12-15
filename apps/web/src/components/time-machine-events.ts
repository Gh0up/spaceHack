/** События повторного запуска «машины времени» (см. components/TimeMachine.tsx). */
export const TIME_MACHINE_EVENT = 'spacehack:time-machine';

export function replayTimeMachine() {
  window.dispatchEvent(new Event(TIME_MACHINE_EVENT));
}
