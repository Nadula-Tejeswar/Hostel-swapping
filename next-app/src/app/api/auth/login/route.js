export async function POST(request) {
  const backendUrl = process.env.BACKEND_URL || 'http://localhost:4000';
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        success: false,
        error: { code: 'INVALID_JSON', message: 'Invalid JSON request body.' },
      },
      { status: 400 }
    );
  }

  try {
    const backendRes = await fetch(`${backendUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });

    const data = await backendRes.json().catch(() => null);
    if (!data) {
      return Response.json(
        {
          success: false,
          error: {
            code: 'BACKEND_EMPTY_RESPONSE',
            message: 'Backend server returned an invalid or empty response.',
          },
        },
        { status: backendRes.status || 502 }
      );
    }

    return Response.json(data, { status: backendRes.status });
  } catch (err) {
    console.error(`[next-app /api/auth/login] Connection error to backend at ${backendUrl}:`, err);
    return Response.json(
      {
        success: false,
        error: {
          code: 'BACKEND_UNAVAILABLE',
          message: `Backend server is unreachable at ${backendUrl}. If hosted on Render free tier, wait 30-50 seconds for it to wake up and try again.`,
        },
      },
      { status: 503 }
    );
  }
}
