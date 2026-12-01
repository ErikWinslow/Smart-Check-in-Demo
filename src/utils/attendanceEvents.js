const subscribersBySession = new Map();

function subscribeAttendance(sessionId, response) {
  const key = String(sessionId);
  let subscribers = subscribersBySession.get(key);
  if (!subscribers) {
    subscribers = new Set();
    subscribersBySession.set(key, subscribers);
  }
  subscribers.add(response);

  let active = true;
  return function unsubscribe() {
    if (!active) return;
    active = false;
    subscribers.delete(response);
    if (subscribers.size === 0) subscribersBySession.delete(key);
  };
}

function publishAttendanceEvent(sessionId, payload) {
  const key = String(sessionId);
  const subscribers = subscribersBySession.get(key);
  if (!subscribers || subscribers.size === 0) return 0;

  const message = `event: attendance\ndata: ${JSON.stringify(payload)}\n\n`;
  let delivered = 0;

  for (const response of subscribers) {
    if (response.destroyed || response.writableEnded) {
      subscribers.delete(response);
      continue;
    }

    try {
      response.write(message);
      delivered += 1;
    } catch {
      subscribers.delete(response);
    }
  }

  if (subscribers.size === 0) subscribersBySession.delete(key);
  return delivered;
}

module.exports = { subscribeAttendance, publishAttendanceEvent };
