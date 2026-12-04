// Tiny in-memory concurrency limiter (no deps). Used by the bulk resume-parser
// fan-out to keep at most N requests in-flight against the BE / LLM provider.
//
// Returned function: limit(fn) → Promise<ReturnType<fn>>
// Usage:
//   const limit = createLimiter(3);
//   const results = await Promise.all(files.map((f) => limit(() => parse(f))));

export function createLimiter(concurrency) {
    if (!Number.isInteger(concurrency) || concurrency < 1) {
        throw new Error(`concurrency must be a positive integer, got ${concurrency}`);
    }

    let active = 0;
    const queue = [];

    const drain = () => {
        if (active >= concurrency || queue.length === 0) return;
        const next = queue.shift();
        active += 1;
        // Wrap the task so settlement always decrements + drains, regardless of
        // whether the task fulfilled or rejected.
        Promise.resolve()
            .then(next.task)
            .then(
                (value) => {
                    active -= 1;
                    next.resolve(value);
                    drain();
                },
                (err) => {
                    active -= 1;
                    next.reject(err);
                    drain();
                },
            );
    };

    const limit = (task) => new Promise((resolve, reject) => {
        queue.push({ task, resolve, reject });
        drain();
    });

    Object.defineProperty(limit, 'pending', {
        get: () => active + queue.length,
    });

    return limit;
}
