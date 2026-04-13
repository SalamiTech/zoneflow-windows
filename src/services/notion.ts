// Notion API integration
// Syncs ideas and session summaries to a Notion database

interface NotionPage {
  id: string;
  title: string;
}

export async function createNotionPage(
  token: string,
  databaseId: string,
  title: string,
  content: string
): Promise<NotionPage | null> {
  try {
    const res = await fetch("https://api.notion.com/v1/pages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28",
      },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: {
          title: {
            title: [{ text: { content: title } }],
          },
        },
        children: [
          {
            object: "block",
            type: "paragraph",
            paragraph: {
              rich_text: [{ text: { content } }],
            },
          },
        ],
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    return { id: data.id, title };
  } catch {
    return null;
  }
}

export async function searchNotionDatabases(token: string): Promise<{ id: string; title: string }[]> {
  try {
    const res = await fetch("https://api.notion.com/v1/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Notion-Version": "2022-06-28",
      },
      body: JSON.stringify({
        filter: { property: "object", value: "database" },
        page_size: 20,
      }),
    });

    if (!res.ok) return [];
    const data = await res.json();
    return data.results.map((db: Record<string, unknown>) => ({
      id: db.id,
      title: ((db.title as { plain_text: string }[])?.[0]?.plain_text) ?? "Untitled",
    }));
  } catch {
    return [];
  }
}
