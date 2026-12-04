import { describe, it, expect } from "vitest";
import {
  parseURL, parsePath, parseAuth, parseHost, stringifyParsedURL, parseFilename,
  parseQuery, stringifyQuery, encodeQueryValue, decodeQueryValue, decode,
  hasProtocol, isScriptProtocol, withoutTrailingSlash, withTrailingSlash,
  withBase, withoutBase, filterQuery, isEmptyURL, joinURL, joinRelativeURL,
  withProtocol, withoutProtocol, resolveURL, withFragment, withoutFragment,
  withoutHost, withQuery, createURL, $URL, isEqual, isSamePath,
} from "../src";

const PR = Symbol.for("ufo:protocolRelative");

describe("encoding", () => {
  it("keeps backtick unescaped in query values", () => {
    expect(encodeQueryValue("a`b^c")).toBe("a`b^c");
  });
  it("decode handles undefined", () => {
    expect(decode(undefined as any)).toBe("");
    expect(decodeQueryValue("a+b")).toBe("a b");
  });
});

describe("parseURL", () => {
  it("special protocols", () => {
    expect(parseURL("  JavaScript:alert(1)")).toEqual({
      protocol: "javascript:", pathname: "alert(1)", href: "JavaScript:alert(1)",
      auth: "", host: "", search: "", hash: "",
    });
    expect(parseURL("data:")).toMatchObject({ protocol: "data:", pathname: "", href: "data:" });
    expect(parseURL("x data:foo").protocol).not.toBe("data:");
  });
  it("defaultProto", () => {
    expect(parseURL("foo.com/a", "https://")).toEqual({
      protocol: "https:", auth: "", host: "foo.com", pathname: "/a", search: "", hash: "",
      [PR]: false,
    });
  });
  it("protocol relative", () => {
    const p: any = parseURL("//host/p");
    expect(p.protocol).toBe("");
    expect(p.host).toBe("host");
    expect(p[PR]).toBe(true);
    expect((parseURL("http://h/p") as any)[PR]).toBe(false);
    expect(stringifyParsedURL(p)).toBe("//host/p");
  });
  it("anchors and edge cases", () => {
    expect(parseURL(" //h/p").host).toBeUndefined();
    expect(parseURL("http://user:pw@h.com:80/p?q#h")).toMatchObject({
      auth: "user:pw", host: "h.com:80", pathname: "/p", search: "?q", hash: "#h",
    });
    expect(parseURL("http://host")).toMatchObject({ host: "host", pathname: "", search: "", hash: "" });
    expect(parseURL("http://host?q")).toMatchObject({ host: "host", pathname: "", search: "?q" });
    expect(parseURL("http://host#h")).toMatchObject({ host: "host", hash: "#h" });
    expect(parseURL("http://")).toMatchObject({ host: "", pathname: "" });
    expect(parseURL("http:\\\\h\\p")).toMatchObject({ host: "h", pathname: "/p" });
    expect(parseURL("file:///C:/x")).toMatchObject({ pathname: "C:/x" });
    expect(parseURL("HTTP://h").protocol).toBe("http:");
  });
  it("parsePath/parseAuth/parseHost defaults", () => {
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("/a#h")).toEqual({ pathname: "/a", search: "", hash: "#h" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseAuth("a%20b:c")).toEqual({ username: "a b", password: "c" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(parseHost("a.com:81")).toEqual({ hostname: "a.com", port: "81" });
  });
  it("stringifyParsedURL / parseFilename", () => {
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ pathname: "/a", search: "x=1", hash: "#h" })).toBe("/a?x=1#h");
    expect(stringifyParsedURL({ pathname: "/a", search: "?x=1" })).toBe("/a?x=1");
    expect(stringifyParsedURL({ protocol: "http:", auth: "u:p", host: "h", pathname: "/" })).toBe("http://u:p@h/");
    expect(parseFilename()).toBeUndefined();
    expect(parseFilename("/a/b.txt", { strict: true })).toBe("b.txt");
  });
});

describe("query", () => {
  it("parseQuery", () => {
    expect(parseQuery()).toEqual({});
    expect(parseQuery("?a=1")).toEqual({ a: "1" });
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect(parseQuery("??a=1")).toEqual({ "?a": "1" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=&b")).toEqual({ a: "", b: "" });
    expect(parseQuery("a=1&&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
    expect(parseQuery("")).toEqual({});
  });
  it("skips __proto__ and constructor", () => {
    const q = parseQuery("__proto__=1&constructor=2&a=3");
    expect(Object.keys(q)).toEqual(["a"]);
    expect(parseQuery("__proto__=x")).toEqual({});
    expect(parseQuery("constructor=x")).toEqual({});
    expect(Object.keys(parseQuery("__proto__"))).toEqual([]);
    expect(Object.keys(parseQuery("constructor"))).toEqual([]);
    expect(parseQuery("__proto__x=1")).toEqual({ __proto__x: "1" });
    expect(parseQuery("constructors=1")).toEqual({ constructors: "1" });
    expect(parseQuery("%5F_proto__=1")).toEqual({});
  });
  it("stringifyQuery", () => {
    expect(stringifyQuery({ a: undefined, b: "", c: [1, 2] })).toBe("b&c=1&c=2");
  });
});

describe("$URL", () => {
  it("getters", () => {
    const u = createURL("http://u:p%40@h.com:81/a%20b?x=1&y=2#frag");
    expect(u.hostname).toBe("h.com");
    expect(u.port).toBe("81");
    expect(u.username).toBe("u");
    expect(u.password).toBe("p@");
    expect(u.search).toBe("?x=1&y=2");
    expect(u.origin).toBe("http://h.com:81");
    expect(u.encodedAuth).toBe("u:p%40");
    expect(u.href).toBe("http://u:p%40@h.com:81/a%20b?x=1&y=2#frag");
    expect(String(u)).toBe(u.href);
    expect(u.toJSON()).toBe(u.href);
    expect(u.searchParams.get("x")).toBe("1");
  });
  it("empty and relative", () => {
    const u = new $URL();
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.search).toBe("");
    expect(u.origin).toBe("");
    expect(u.href).toBe("");
    expect(u.hasProtocol).toBe(0);
    const r = new $URL("a/b?x=1");
    expect(r.href).toBe("a/b?x=1");
    expect(r.isAbsolute).toBe(false);
    expect(new $URL("/a").isAbsolute).toBe(true);
    expect(new $URL("/a").href).toBe("/a");
    expect(new $URL("http://u@h/").encodedAuth).toBe("u");
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
  it("searchParams", () => {
    const u = new $URL("/p?a=1&a=2");
    u.query.n = 5 as any;
    u.query.o = { z: 1 };
    const sp = u.searchParams;
    expect(sp.getAll("a")).toEqual(["1", "2"]);
    expect(sp.get("n")).toBe("5");
    expect(sp.get("o")).toBe('{"z":1}');
  });
  it("append", () => {
    const u = new $URL("http://h/a?x=1#old");
    u.append(new $URL("b?y=2#new"));
    expect(u.href).toBe("http://h/a/b?x=1&y=2#new");
    const v = new $URL("http://h/a#keep");
    v.append(new $URL("?y=2"));
    expect(v.pathname).toBe("/a");
    expect(v.hash).toBe("#keep");
    expect(() => v.append(new $URL("http://x"))).toThrow("Cannot append");
  });
});

describe("utils", () => {
  it("hasProtocol", () => {
    expect(hasProtocol("http://a")).toBe(true);
    expect(hasProtocol(" http://a", { strict: true })).toBe(true);
    expect(hasProtocol("a/b:http://x", { strict: true })).toBe(false);
    expect(hasProtocol("http:/a", { strict: true })).toBe(true);
    expect(hasProtocol("http:///a", { strict: true })).toBe(true);
    expect(hasProtocol("ab:\\\\x", { strict: true })).toBe(true);
    expect(hasProtocol("//a", true)).toBe(true);
    expect(hasProtocol("x//a", true)).toBe(false);
    expect(hasProtocol("/ /a", true)).toBe(true);
    expect(hasProtocol("a/ /b", true)).toBe(false);
    expect(hasProtocol("//", true)).toBe(false);
  });
  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" DATA:")).toBe(true);
    expect(isScriptProtocol("\0blob:")).toBe(true);
    expect(isScriptProtocol("javascript:x")).toBe(false);
    expect(isScriptProtocol("x javascript:")).toBe(false);
    expect(isScriptProtocol("http:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  it("trailing slash", () => {
    expect(withoutTrailingSlash("/a/b", true)).toBe("/a/b");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a/?x=1#h", true)).toBe("/a?x=1#h");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a/", true)).toBe("/a");
    expect(withoutTrailingSlash("/?x", true)).toBe("/?x");
    expect(withoutTrailingSlash("/a?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/?x=1?y", true)).toBe("/a?x=1?y");
    expect(withTrailingSlash("/a?x=1?y", true)).toBe("/a/?x=1?y");
    expect(withTrailingSlash("/a/?x=1?y", true)).toBe("/a/?x=1?y");
    expect(withTrailingSlash("/a", true)).toBe("/a/");
    expect(withTrailingSlash("/a/", true)).toBe("/a/");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("/a/b?x#h", true)).toBe("/a/b/?x#h");
  });
  it("withBase / withoutBase", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("http://x", "/b")).toBe("http://x");
    expect(withBase("/b?x=1", "/b")).toBe("/b?x=1");
    expect(withBase("/b", "/b")).toBe("/b");
    expect(withBase("/b/c", "/b")).toBe("/b/c");
    expect(withBase("/bc", "/b")).toBe("/b/bc");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/b?x=1", "/b")).toBe("/?x=1");
    expect(withoutBase("/bc", "/b")).toBe("/bc");
    expect(withoutBase("/b//evil.com", "/b")).toBe("/evil.com");
    expect(withoutBase("/b///evil.com", "/b")).toBe("/evil.com");
    expect(withoutBase("/b/x", "/b")).toBe("/x");
    expect(withoutBase("/b", "/b")).toBe("/");
    expect(withoutBase("/c", "/b")).toBe("/c");
  });
  it("filterQuery / withQuery", () => {
    const pred = () => false;
    expect(filterQuery("/a", pred)).toBe("/a");
    expect(filterQuery("/a#x", pred)).toBe("/a#x");
    expect(filterQuery("/a?x=1&y=2", (k) => k === "x")).toBe("/a?x=1");
    expect(withQuery("/a?x=1", { y: 2 })).toBe("/a?x=1&y=2");
  });
  it("isEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL("a")).toBe(false);
    expect(isEmptyURL(" ")).toBe(false);
  });
  it("joinURL / joinRelativeURL", () => {
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("", "x")).toBe("x");
    expect(joinURL("a", "./b", "/c")).toBe("a/b/c");
    expect(joinURL("a", "b./c")).toBe("a/b./c");
    expect(joinURL("a", "x/")).toBe("a/x/");
    expect(joinRelativeURL("/", "", "/a/")).toBe("/a/");
    expect(joinRelativeURL("/a", "/", "b")).toBe("/a/b");
    expect(joinRelativeURL("a")).toBe("a");
    expect(joinRelativeURL("http://x.com", "..", "b")).toBe("http://x.com/b");
    expect(joinRelativeURL("a/b", "../../../../c")).toBe("../c");
    expect(joinRelativeURL("a", "../b")).toBe("b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a./b", "c")).toBe("a./b/c");
    expect(joinRelativeURL("a/./b", "c")).toBe("a/b/c");
    expect(joinRelativeURL("http://a.com/x", "y")).toBe("http://a.com/x/y");
    expect(joinRelativeURL("a:/", "b/c")).toBe("a:/b/c");
    expect(joinRelativeURL("a", "b:/x/y")).toBe("a/b:/x/y");
  });
  it("protocols", () => {
    expect(withProtocol("//a", "https://")).toBe("https://a");
    expect(withProtocol("///a", "")).toBe("a");
    expect(withoutProtocol("http://a/b")).toBe("a/b");
    expect(withProtocol("a", "x:")).toBe("x:a");
  });
  it("resolveURL", () => {
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a", "b")).toBe("/a/b");
    expect(resolveURL("/a", "?")).toBe("/a");
    expect(resolveURL("/a", "#")).toBe("/a");
    expect(resolveURL("/a#h", "#")).toBe("/a#h");
    expect(resolveURL("/a#h", "#g")).toBe("/a#g");
    expect(resolveURL("/a#h", "b")).toBe("/a/b#h");
    expect(resolveURL("/a?x=1", "?")).toBe("/a?x=1");
    expect(resolveURL("/a?x=1", "?y=2")).toBe("/a?x=1&y=2");
    expect(resolveURL("/a?", "?y=2")).toBe("/a?y=2");
    expect(resolveURL("/a", "?y=2")).toBe("/a?y=2");
    expect(resolveURL("/a?x=1", "?x=2")).toBe("/a?x=2");
    expect(resolveURL("/a?x=1", "b")).toBe("/a/b?x=1");
    expect(resolveURL("", "?y=1")).toBe("?y=1");
    expect(resolveURL("", "#h")).toBe("#h");
    expect(resolveURL("http://h", "#h")).toBe("http://h#h");
    expect(resolveURL("http://h", "?q=1#h")).toBe("http://h?q=1#h");
  });
  it("fragments / host", () => {
    expect(withFragment("/a", "")).toBe("/a");
    expect(withFragment("/a#x", "#")).toBe("/a#x");
    expect(withFragment("/a", "h")).toBe("/a#h");
    expect(withFragment("/a#x", "h")).toBe("/a#h");
    expect(withoutFragment("/a#x")).toBe("/a");
    expect(withoutHost("http://h")).toBe("/");
    expect(withoutHost("http://h/a?b#c")).toBe("/a?b#c");
    expect(isEqual("/a", "a")).toBe(true);
    expect(isSamePath("/a/", "/a")).toBe(true);
  });
});
