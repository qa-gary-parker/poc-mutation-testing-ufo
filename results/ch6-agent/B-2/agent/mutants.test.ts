import { describe, it, expect } from "vitest";
import {
  encodeQueryValue,
  encodeHost,
  parseURL,
  parsePath,
  parseAuth,
  parseHost,
  stringifyParsedURL,
  parseQuery,
  createURL,
  $URL,
  hasProtocol,
  isScriptProtocol,
  hasTrailingSlash,
  withoutTrailingSlash,
  withTrailingSlash,
  withoutLeadingSlash,
  withBase,
  withoutBase,
  withQuery,
  filterQuery,
  isEmptyURL,
  joinURL,
  joinRelativeURL,
  resolveURL,
  withFragment,
  withoutHost,
  withoutProtocol,
  isNonEmptyURL,
} from "../src";

describe("encoding", () => {
  it("keeps backtick in query value", () => {
    expect(encodeQueryValue("a`b")).toBe("a`b");
  });
  it("encodeHost default", () => {
    expect(encodeHost()).toBe("");
  });
});

describe("parse", () => {
  it("special protocols", () => {
    expect(parseURL("  javascript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "javascript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("data:")).toMatchObject({ protocol: "data:", pathname: "" });
    expect(parseURL("DATA:x").protocol).toBe("data:");
    expect(parseURL("\0blob:x").protocol).toBe("blob:");
  });
  it("defaultProto", () => {
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  it("protocol relative / empty parts", () => {
    const p = parseURL("//foo.com");
    expect(p).toMatchObject({
      protocol: "",
      auth: "",
      host: "foo.com",
      pathname: "",
      search: "",
      hash: "",
    });
    expect(stringifyParsedURL(p)).toBe("//foo.com");
    expect(parseURL("http://")).toMatchObject({ host: "", pathname: "" });
    expect(parseURL("http://u:p@h/x")).toMatchObject({ auth: "u:p", host: "h" });
    expect(parseURL("  http://h/x").host).toBe("h");
    expect(parseURL("http://h?a=1")).toMatchObject({
      host: "h",
      pathname: "",
      search: "?a=1",
    });
    expect(parseURL("file:///C:/x").pathname).toBe("C:/x");
  });
  it("parsePath/parseAuth/parseHost/stringify defaults", () => {
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("/a")).toEqual({ pathname: "/a", search: "", hash: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(parseHost("a.com:80")).toEqual({ hostname: "a.com", port: "80" });
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ pathname: "/a", search: "?x" })).toBe("/a?x");
    expect(stringifyParsedURL({ pathname: "/a", search: "x" })).toBe("/a?x");
    expect(stringifyParsedURL({ protocol: "http:", host: "h" })).toBe("http://h");
  });
});

describe("query", () => {
  it("parseQuery", () => {
    expect(parseQuery()).toEqual({});
    expect(parseQuery("")).toEqual({});
    expect(parseQuery("?a=1")).toEqual({ a: "1" });
    expect(parseQuery("a=?1")).toEqual({ a: "?1" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(Object.keys(parseQuery("&&"))).toEqual([]);
    expect(Object.keys(parseQuery("__proto__=1&constructor=2&a=3"))).toEqual([
      "a",
    ]);
    expect(Object.keys(parseQuery("constructor=2&a=3"))).toEqual(["a"]);
    expect(Object.keys(parseQuery("__proto__=2&a=3"))).toEqual(["a"]);
    expect(Object.keys(parseQuery("constructors=2&__proto__x=3&_=1"))).toEqual([
      "constructors",
      "__proto__x",
      "_",
    ]);
  });
});

describe("$URL", () => {
  it("defaults", () => {
    const u = createURL("");
    expect(u.protocol).toBe("");
    expect(u.host).toBe("");
    expect(u.auth).toBe("");
    expect(u.hash).toBe("");
    expect(u.pathname).toBe("");
    expect(u.search).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.origin).toBe("");
    expect(u.href).toBe("");
    expect(new $URL().href).toBe("");
  });
  it("isAbsolute", () => {
    expect(createURL("/a").isAbsolute).toBeTruthy();
    expect(createURL("a/b").isAbsolute).toBeFalsy();
    expect(createURL("a/b").href).toBe("a/b");
    expect(createURL("/a").href).toBe("/a");
  });
  it("search", () => {
    expect(createURL("/a?x=1").search).toBe("?x=1");
    expect(createURL("/a?").search).toBe("");
  });
  it("searchParams", () => {
    const u = createURL("/a");
    u.query = { a: "1", b: ["x", "y"], c: 5 as any, d: { z: 1 } };
    expect(u.searchParams.get("c")).toBe("5");
    expect(u.searchParams.get("d")).toBe('{"z":1}');
    expect(u.searchParams.getAll("b")).toEqual(["x", "y"]);
    expect(u.searchParams.get("a")).toBe("1");
  });
  it("auth", () => {
    const u = createURL("http://us%40er:pa ss@h.com:81/p");
    expect(u.encodedAuth).toBe("us%40er:pa%20ss");
    expect(u.href).toBe("http://us%40er:pa%20ss@h.com:81/p");
    expect(createURL("http://user@h.com/").encodedAuth).toBe("user");
  });
  it("href with protocol but relative path", () => {
    const v = createURL("/a");
    v.protocol = "";
    expect(v.href).toBe("/a");
  });
  it("append", () => {
    const a = createURL("/a?x=1#h");
    a.append(createURL("b?y=2"));
    expect(a.href).toBe("/a/b?x=1&y=2#h");
    const b = createURL("/a#h");
    b.append(createURL("#n"));
    expect(b.hash).toBe("#n");
    const c = createURL("/a#h");
    c.append(createURL("b"));
    expect(c.hash).toBe("#h");
    const d = createURL("/a");
    d.append(createURL(""));
    expect(d.pathname).toBe("/a");
    expect(() => a.append(createURL("http://x"))).toThrow();
    expect(createURL("/a").toJSON()).toBe("/a");
    expect(String(createURL("/a"))).toBe("/a");
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
});

describe("utils", () => {
  it("hasProtocol regexes", () => {
    expect(hasProtocol("foo bar http://x")).toBe(true);
    expect(hasProtocol("ab:x/ab://x", { strict: true })).toBe(false);
    expect(hasProtocol("ab://x", { strict: true })).toBe(true);
    expect(hasProtocol("ab:/x", { strict: true })).toBe(true);
    expect(hasProtocol("ab:x", { strict: true })).toBe(false);
    expect(hasProtocol("/ /x/ //y", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("a//b", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("/ /a", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("x//a", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("//", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("!!ab://x", { strict: true })).toBe(false);
    expect(hasProtocol("! ab://x", { strict: true })).toBe(false);
  });
  it("parseURL anchors", () => {
    expect(parseURL("x javascript:a").protocol).toBe("");
    expect(parseURL("ab://h/x").protocol).toBe("ab:");
    expect(parseURL("!!ab://h/x").protocol).toBeUndefined();
  });
  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" JavaScript:")).toBe(true);
    expect(isScriptProtocol("\0data:")).toBe(true);
    expect(isScriptProtocol("javascript:x")).toBe(false);
    expect(isScriptProtocol("xjavascript:")).toBe(false);
    expect(isScriptProtocol("x javascript:")).toBe(false);
    expect(isScriptProtocol("http:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  it("trailing slash", () => {
    expect(hasTrailingSlash("/a/b", true)).toBe(false);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
    expect(hasTrailingSlash("/a/?x", true)).toBe(true);
    expect(hasTrailingSlash("/a/#x", true)).toBe(true);
    expect(hasTrailingSlash("/a/b?x", true)).toBe(false);
    expect(hasTrailingSlash("/a/b", false)).toBe(false);
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/?x=1/?y", true)).toBe("/a?x=1/?y");
    expect(withoutTrailingSlash("/a/?x=1?y=2", true)).toBe("/a?x=1?y=2");
    expect(withoutTrailingSlash("/a/?x=1#f/", true)).toBe("/a?x=1#f/");
    expect(withoutTrailingSlash("/?x", true)).toBe("/?x");
    expect(withoutTrailingSlash("/#x", true)).toBe("/#x");
    expect(withoutTrailingSlash("/")).toBe("/");
    expect(withTrailingSlash("/a?x", true)).toBe("/a/?x");
    expect(withTrailingSlash("/a?x?y", true)).toBe("/a/?x?y");
    expect(withTrailingSlash("/a?x#h", true)).toBe("/a/?x#h");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("/a/", true)).toBe("/a/");
    expect(withoutLeadingSlash("")).toBe("/");
  });
  it("withBase / withoutBase", () => {
    expect(withBase("/foo", "")).toBe("/foo");
    expect(withBase("/foo", "/")).toBe("/foo");
    expect(withBase("/foo", "/b")).toBe("/b/foo");
    expect(withBase("/admin?x=1", "/admin")).toBe("/admin?x=1");
    expect(withBase("/admin-x", "/admin")).toBe("/admin/admin-x");
    expect(withBase("/admin/x", "/admin")).toBe("/admin/x");
    expect(withBase("/admin", "/admin")).toBe("/admin");
    expect(withoutBase("/foo", "")).toBe("/foo");
    expect(withoutBase("/foo", "/")).toBe("/foo");
    expect(withoutBase("/foo/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/foo?x", "/foo")).toBe("/?x");
    expect(withoutBase("/foo", "/foo")).toBe("/");
    expect(withoutBase("/foox", "/foo")).toBe("/foox");
    expect(withoutBase("/bar", "/foo")).toBe("/bar");
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy/a//b", "/legacy")).toBe("/a//b");
  });
  it("query helpers", () => {
    expect(filterQuery("/a", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&y=2", (k) => k === "y")).toBe("/a?y=2");
    expect(filterQuery("/a#h?x=1", () => false)).toBe("/a#h?x=1");
    expect(withQuery("/a?x=1", { y: 2 })).toBe("/a?x=1&y=2");
  });
  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL("a")).toBe(false);
    expect(isEmptyURL(" ")).toBe(false);
    expect(isNonEmptyURL("/a")).toBeTruthy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("")).toBeFalsy();
  });
  it("joinURL", () => {
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("", "/", "")).toBe("");
    expect(joinURL("", "/a", "b")).toBe("/a/b");
    expect(joinURL("a", "./b", "/c")).toBe("a/b/c");
    expect(joinURL("a", "x./b")).toBe("a/x./b");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/", "/", "a")).toBe("/a");
    expect(joinRelativeURL("/a", "/", "", "b")).toBe("/a/b");
    expect(joinRelativeURL("a", "", "/")).toBe("a/");
    expect(joinRelativeURL("http://x.com", "..", "a")).toBe("http://x.com/a");
    expect(joinRelativeURL("a", "../../b")).toBe("b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("x./a")).toBe("x./a");
  });
  it("withProtocol / withoutHost / withFragment", () => {
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withoutProtocol("//a.com")).toBe("a.com");
    expect(withoutProtocol("a.com")).toBe("a.com");
    expect(withoutHost("http://a.com")).toBe("/");
    expect(withoutHost("http://a.com/x?y#z")).toBe("/x?y#z");
    expect(withFragment("/a", "")).toBe("/a");
    expect(withFragment("/a", "#")).toBe("/a");
    expect(withFragment("/a#b", "c d")).toBe("/a#c%20d");
  });
  it("resolveURL", () => {
    expect(() => resolveURL(1 as any)).toThrow(TypeError);
    expect(resolveURL("/a")).toBe("/a");
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a?x=1#h", "/", "")).toBe("/a?x=1#h");
    expect(resolveURL("/a", "b")).toBe("/a/b");
    expect(resolveURL("/a#h", "b#n")).toBe("/a/b#n");
    expect(resolveURL("/a#h", "b#")).toBe("/a/b#h");
    expect(resolveURL("/a#h", "b")).toBe("/a/b#h");
    expect(resolveURL("/a", "#n")).toBe("/a#n");
    expect(resolveURL("/a#h", "#")).toBe("/a#h");
    expect(resolveURL("/a", "?y=2")).toBe("/a?y=2");
    expect(resolveURL("/a", "b?")).toBe("/a/b");
    expect(resolveURL("/a?", "b?y=2")).toBe("/a/b?y=2");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?")).toBe("/a/b?x=1");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("/a", "?")).toBe("/a");
    expect(resolveURL("http://h.com", "b", "c")).toBe("http://h.com/b/c");
  });
});
