import { describe, expect, it, vi } from "vitest";
import { usWastewaterArticles } from "./content/usWastewaterBlog";
import { insertArticles } from "./scripts/seedUsWastewaterBlog";
import { US_STATE_NAMES } from "../shared/usStateNames";

describe("US wastewater journal release", () => {
  it("pairs all three articles with their actual state pages, official references and scope", () => {
    expect(new Set(usWastewaterArticles.map(post => post.slug)).size).toBe(3);
    for (const code of ["NV", "SC", "GA"]) {
      const state = US_STATE_NAMES.find(item => item.code === code)!;
      const post = usWastewaterArticles.find(item => item.tags.split(",").includes(state.name))!;
      expect(post.slug).toMatch(/^[a-z0-9-]{1,200}$/);
      expect(post.content).toContain('href="/us/states/' + state.slug);
      expect(post.content).toContain("Technical review is pending");
      expect(post.content).toContain("edition");
      expect(post.content).not.toMatch(/<script|javascript:|href="\/quiz/);
      const sources = Array.from(post.content.matchAll(/href="(https:[^"]+)"/g), match => new URL(match[1]));
      expect(sources.length).toBeGreaterThanOrEqual(3);
      expect(sources.every(source => /(?:\.gov|\.nvwea\.org|(?:^|\.)gowpi\.org)$/.test(source.hostname))).toBe(true);
    }
  });

  function connection() {
    return { beginTransaction: vi.fn(), execute: vi.fn(), commit: vi.fn(), rollback: vi.fn() };
  }

  it("only inserts new rows and commits once for the entire batch", async () => {
    const db = connection();
    await insertArticles(db);
    expect(db.beginTransaction).toHaveBeenCalledOnce();
    expect(db.execute).toHaveBeenCalledTimes(3);
    for (const [statement, params] of db.execute.mock.calls) {
      expect(statement).toMatch(/^INSERT INTO blog_posts/);
      expect(statement).not.toMatch(/UPDATE|REPLACE|IGNORE/);
      expect(params).toHaveLength(8);
    }
    expect(db.commit).toHaveBeenCalledOnce();
    expect(db.rollback).not.toHaveBeenCalled();
  });

  it("rolls back the whole group on a slug collision", async () => {
    const db = connection();
    db.execute.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("Duplicate slug"));
    await expect(insertArticles(db)).rejects.toThrow("Duplicate slug");
    expect(db.execute).toHaveBeenCalledTimes(2);
    expect(db.rollback).toHaveBeenCalledOnce();
    expect(db.commit).not.toHaveBeenCalled();
  });
});
