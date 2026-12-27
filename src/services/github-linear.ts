// GitHub and Linear integrations: post a short focus log comment on the
// configured issue each time a focus session completes.

const GITHUB_ISSUE = /github\.com\/([^/]+)\/([^/]+)\/(?:issues|pull)\/(\d+)/;
const LINEAR_ISSUE = /linear\.app\/[^/]+\/issue\/([A-Za-z0-9]+-\d+)/;

function focusLog(focusMinutes: number): string {
  return `**ZoneFlow Focus Log**\n- Focus time: ${focusMinutes} minutes\n- Date: ${new Date().toLocaleDateString()}`;
}

export function parseGitHubIssueUrl(url: string) {
  const m = url.match(GITHUB_ISSUE);
  return m ? { owner: m[1], repo: m[2], number: Number(m[3]) } : null;
}

export function parseLinearIssueUrl(url: string) {
  return url.match(LINEAR_ISSUE)?.[1] ?? null;
}

export async function logFocusToGitHub(token: string, issueUrl: string, focusMinutes: number): Promise<boolean> {
  const issue = parseGitHubIssueUrl(issueUrl);
  if (!token || !issue) return false;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${issue.owner}/${issue.repo}/issues/${issue.number}/comments`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ body: focusLog(focusMinutes) }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function logFocusToLinear(apiKey: string, issueUrl: string, focusMinutes: number): Promise<boolean> {
  const issueId = parseLinearIssueUrl(issueUrl);
  if (!apiKey || !issueId) return false;
  try {
    const res = await fetch("https://api.linear.app/graphql", {
      method: "POST",
      headers: { Authorization: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "mutation($issueId: String!, $body: String!) { commentCreate(input: { issueId: $issueId, body: $body }) { success } }",
        variables: { issueId, body: focusLog(focusMinutes) },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
