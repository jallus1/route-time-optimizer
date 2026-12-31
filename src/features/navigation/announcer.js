// Decides what to say before each turn. No screen code.
const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const withoutStop = (text) => text.replace(/\.\s*$/, '');

export function spokenDistance(metres) {
  if (metres >= 950) return `${(metres / 1000).toFixed(1).replace('.0', '')} kilometre${metres >= 1050 ? 's' : ''}`;
  return `${Math.max(50, Math.round(metres / 50) * 50)} metres`;
}

// Decides what to say for a turn, and says each thing once. Faster means earlier.
export class Announcer {
  #said = new Set();

  next(tracker, speed) {
    const { index, step, metres, after } = tracker.upcoming();
    const early = Math.max(200, speed * 18);
    const now = Math.max(35, speed * 4);
    if (metres <= now) {
      if (this.#said.has(`${index}:now`)) return null;
      this.#said.add(`${index}:now`);
      this.#said.add(`${index}:early`);
      let text = withoutStop(step.text);
      if (after && step.km * 1000 <= 45) {
        this.#said.add(`${index + 1}:now`);
        this.#said.add(`${index + 1}:early`);
        text += `, then ${withoutStop(lowerFirst(after.text))}`;
      }
      return `${text}.`;
    }
    if (metres <= early && !this.#said.has(`${index}:early`)) {
      this.#said.add(`${index}:early`);
      return metres < now * 2 ? null : `In ${spokenDistance(metres)}, ${withoutStop(lowerFirst(step.text))}.`;
    }
    return null;
  }
}
