// GitHub and Linear integrations
// Logs focus time to issues/PRs via API

export async function logFocusToGitHub(
  token: string,
  owner: string,
  repo: string,
  issueNumber: number,
  focusMinutes: number,
  sessionCount: number
): Promise<boolean> {
  try {
    const body = `**ZoneFlow Focus Log**\n- Focus time: ${focusMinutes} minutes\n- Sessions: ${sessionCount}\n- Date: ${new Date().toLocaleDateString()}`;

    const res = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/issues/${issueNumber}/comments`,
      {
        method: "POST",
        headers: {
          Authorization: `token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ body }),
      }
    );

    return res.ok;
  } catch {
    return false;
  }
}

export async function logFocusToLinear(
  apiKey: string,
  issueId: string,
  focusMinutes: number,
  sessionCount: number
): Promise<boolean> {
  try {
    const comment = `**ZoneFlow Focus Log**\n- Focus time: ${focusMinutes} minutes\n- Sessions: ${sessionCount}\n- Date: ${new Date().toLocaleDateString()}`;

    const res = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `mutation { commentCreate(input: { issueId: "${issueId}", body: "${comment.replace(/\n/g, "\\n")}" }) { success } }`,
      }),
    });

    return res.ok;
  } catch {
    return false;
  }
}
