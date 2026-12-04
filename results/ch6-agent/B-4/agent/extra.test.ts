import { describe, it, expect } from "vitest";
import {
  encodeQueryValue,
  encodeHost,
  parseURL,
  parsePath,
  parseHost,
  parseAuth,
  parseQuery,
  stringifyParsedURL,
  createURL,
  $URL,
  hasProtocol,
  isScriptProtocol,
  hasTrailingSlash,
  withoutTrailingSlash,
  withTrailingSlash,
  withLeadingSlash,
  withoutLeadingSlash,
  cleanDoubleSlashes,
  withBase,
  withoutBase,
  filterQuery,
  isEmptyURL,
  isNonEmptyURL,
  joinURL,
  joinRelativeURL,
  resolveURL,
  withFragment,
  withoutFragment,
  withQuery,
} from "../src";

describe("encoding", () => {
  it("keeps backticks in query values", () => {
    expect(encodeQueryValue("a`b")).toBe("a`b");
  });
  it("encodeHost default", () => {
    expect(encodeHost()).toBe("");
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
  });
});

describe("parse", () => {
  it("defaults", () => {
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ pathname: "/a" })).toBe("/a");
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });
  it("special protocols", () => {
    expect(parseURL("javascript:")).toEqual({
      protocol: "javascript:",
      pathname: "",
      href: "javascript:",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("  \0JavaScript:alert(1)").protocol).toBe("javascript:");
    expect(parseURL("data:text/html").pathname).toBe("text/html");
    expect(parseURL("foo/data:bar").protocol).toBeUndefined();
    expect(parseURL("x javascript:a").protocol).not.toBe("javascript:");
    expect(parseURL("x-data:a/b").protocol).not.toBe("data:");
  });
  it("default protocol", () => {
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  it("protocol relative", () => {
    const p = parseURL("//foo.com/a");
    expect(p.protocol).toBe("");
    expect(p.host).toBe("foo.com");
    expect(stringifyParsedURL(p)).toBe("//foo.com/a");
    expect(p[Symbol.for("ufo:protocolRelative") as any]).toBe(true);
    expect(
      (parseURL("http://foo.com") as any)[Symbol.for("ufo:protocolRelative")],
    ).toBe(false);
  });
  it("host/path splitting", () => {
    expect(parseURL("http://foo.com")).toMatchObject({
      host: "foo.com",
      pathname: "",
      search: "",
      hash: "",
      auth: "",
    });
    expect(parseURL("http://foo.com?a=1")).toMatchObject({
      host: "foo.com",
      search: "?a=1",
    });
    expect(parseURL("http://u:p@foo.com/x")).toMatchObject({
      auth: "u:p",
      host: "foo.com",
    });
    expect(parseURL("  http://foo.com").protocol).toBe("http:");
    expect(parseURL("file:///C:/a").pathname).toBe("C:/a");
    expect(parseURL("http:\\\\foo.com\\a").pathname).toBe("/a");
  });
  it("parseHost/parseAuth", () => {
    expect(parseHost("foo.com:8080")).toEqual({
      hostname: "foo.com",
      port: "8080",
    });
    expect(parseAuth("a%20b:c")).toEqual({ username: "a b", password: "c" });
  });
  it("stringify search/hash", () => {
    expect(stringifyParsedURL({ pathname: "/", search: "a=1" })).toBe("/?a=1");
    expect(
      stringifyParsedURL({ pathname: "/", search: "?a=1", hash: "#h" }),
    ).toBe("/?a=1#h");
  });
});

describe("parseQuery", () => {
  it("handles leading ?, empty, and prototype keys", () => {
    expect(parseQuery("?a=1")).toEqual({ a: "1" });
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect(parseQuery("??a=1")).toEqual({ "?a": "1" });
    expect(parseQuery("")).toEqual({});
    expect(parseQuery("a=1&&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(Object.keys(parseQuery("constructor=y"))).toEqual([]);
    expect(Object.keys(parseQuery("__proto__=y"))).toEqual([]);
    expect(Object.keys(parseQuery("__proto__=x&constructor=y&ok=1"))).toEqual([
      "ok",
    ]);
    expect(Object.keys(parseQuery("constructors=y&_proto__=1"))).toEqual([
      "constructors",
      "_proto__",
    ]);
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
  });
});

describe("$URL", () => {
  it("defaults", () => {
    const u = new $URL();
    expect(u.href).toBe("");
    expect(u.protocol).toBe("");
    expect(u.host).toBe("");
    expect(u.auth).toBe("");
    expect(u.hash).toBe("");
    expect(u.pathname).toBe("");
    expect(u.search).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.username).toBe("");
    expect(u.origin).toBe("");
    expect(u.encodedAuth).toBe("");
  });
  it("createURL", () => {
    const u = createURL("http://u:p%40@foo.com:81/a b?x=1&y=2&y=3#h");
    expect(u).toBeInstanceOf($URL);
    expect(u.hostname).toBe("foo.com");
    expect(u.port).toBe("81");
    expect(u.username).toBe("u");
    expect(u.password).toBe("p@");
    expect(u.encodedAuth).toBe("u:p%40");
    expect(u.href).toBe("http://u:p%40@foo.com:81/a%20b?x=1&y=2&y=3#h");
    expect(u.origin).toBe("http://foo.com:81");
    expect(`${u}`).toBe(u.href);
    expect(u.toJSON()).toBe(u.href);
  });
  it("auth without password", () => {
    expect(createURL("http://u@foo.com/").encodedAuth).toBe("u");
    expect(createURL("http://u@foo.com/").password).toBe("");
  });
  it("isAbsolute / href", () => {
    expect(createURL("/a").isAbsolute).toBe(true);
    expect(createURL("a").isAbsolute).toBe(false);
    expect(createURL("a?x=1").href).toBe("a?x=1");
    expect(createURL("/a").href).toBe("/a");
    expect(createURL("//foo.com/a").href).toBe("/a");
    expect(createURL("http://foo.com").href).toBe("http://foo.com");
  });
  it("searchParams", () => {
    const u = createURL("/a?x=1&y=2&y=3");
    u.query.n = 5 as any;
    u.query.o = { a: 1 } as any;
    const sp = u.searchParams;
    expect(sp.get("x")).toBe("1");
    expect(sp.getAll("y")).toEqual(["2", "3"]);
    expect(sp.get("n")).toBe("5");
    expect(sp.get("o")).toBe('{"a":1}');
  });
  it("append", () => {
    const u = createURL("http://foo.com/a?x=1#h");
    u.append(createURL("b?y=2"));
    expect(u.href).toBe("http://foo.com/a/b?x=1&y=2#h");
    const v = createURL("http://foo.com/a#h");
    v.append(createURL("?z=1"));
    expect(v.pathname).toBe("/a");
    expect(v.hash).toBe("#h");
    v.append(createURL("#g"));
    expect(v.hash).toBe("#g");
    expect(() => v.append(createURL("http://x.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
});

describe("utils", () => {
  it("hasProtocol", () => {
    expect(hasProtocol("http://a", { strict: true })).toBe(true);
    expect(hasProtocol(" http://a", { strict: true })).toBe(true);
    expect(hasProtocol("a/http://a", { strict: true })).toBe(false);
    expect(hasProtocol("a/b:/c", { strict: true })).toBe(false);
    expect(hasProtocol("ab:/c", { strict: true })).toBe(true);
    expect(hasProtocol("ab:///c", { strict: true })).toBe(true);
    expect(hasProtocol("ab:c", { strict: true })).toBe(false);
    expect(hasProtocol("//a", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("a//b", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("/a//b", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("x/http://a")).toBe(false);
  });
  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" \0DATA:")).toBe(true);
    expect(isScriptProtocol("javascript:alert")).toBe(false);
    expect(isScriptProtocol("x javascript:")).toBe(false);
    expect(isScriptProtocol("a:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  it("trailing slash", () => {
    expect(hasTrailingSlash("/a/b", true)).toBe(false);
    expect(hasTrailingSlash("/a/?q", true)).toBe(true);
    expect(hasTrailingSlash("/a/#h", true)).toBe(true);
    expect(hasTrailingSlash("/a/", true)).toBe(true);
    expect(hasTrailingSlash()).toBe(false);
    expect(withoutTrailingSlash()).toBe("/");
    expect(withoutTrailingSlash("/a/")).toBe("/a");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a", true)).toBe("/a");
    expect(withoutTrailingSlash("/a?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/?x=1", true)).toBe("/?x=1");
    expect(withTrailingSlash()).toBe("/");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a?x=1", true)).toBe("/a/?x=1");
    expect(withTrailingSlash("/a#h", true)).toBe("/a/#h");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("/a/", true)).toBe("/a/");
  });
  it("leading slash and double slashes defaults", () => {
    expect(withLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash()).toBe("/");
    expect(cleanDoubleSlashes()).toBe("");
    expect(cleanDoubleSlashes("a//b")).toBe("a/b");
  });
  it("withBase / withoutBase", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("/a", "/b")).toBe("/b/a");
    expect(withBase("/b?x=1", "/b")).toBe("/b?x=1");
    expect(withBase("/b-x", "/b")).toBe("/b/b-x");
    expect(withBase("/b", "/b")).toBe("/b");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a", "/")).toBe("/a");
    expect(withoutBase("/b/a", "/b")).toBe("/a");
    expect(withoutBase("/b?x=1", "/b")).toBe("/?x=1");
    expect(withoutBase("/b", "/b")).toBe("/");
    expect(withoutBase("/b-x", "/b")).toBe("/b-x");
    expect(withoutBase("/b//evil.com", "/b")).toBe("/evil.com");
    expect(withoutBase("/c/a", "/b")).toBe("/c/a");
  });
  it("filterQuery / withQuery", () => {
    expect(filterQuery("/a", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&y=2", (k) => k !== "x")).toBe("/a?y=2");
    expect(withQuery("/a?x=1", { y: "2" })).toBe("/a?x=1&y=2");
  });
  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL("a")).toBe(false);
    expect(isNonEmptyURL("")).toBeFalsy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("a")).toBeTruthy();
  });
  it("joinURL", () => {
    expect(joinURL("a", "", "/", "b")).toBe("a/b");
    expect(joinURL("", "/b")).toBe("/b");
    expect(joinURL("a", "./b")).toBe("a/b");
    expect(joinURL("a", "/b")).toBe("a/b");
    expect(joinURL("a", "x./b")).toBe("a/x./b");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/", "/", "a")).toBe("/a");
    expect(joinRelativeURL("/a", "", "b")).toBe("/a/b");
    expect(joinRelativeURL("a", "/", "b")).toBe("a/b");
    expect(joinRelativeURL("/a", "../b", "./c")).toBe("/b/c");
    expect(joinRelativeURL("http://foo.com", "..", "a")).toBe(
      "http://foo.com/a",
    );
    expect(joinRelativeURL("http://foo.com/a", "b")).toBe(
      "http://foo.com/a/b",
    );
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a./b", "c")).toBe("a./b/c");
    expect(joinRelativeURL("a/", "b/")).toBe("a/b/");
  });
  it("resolveURL", () => {
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL("/a?x=1", "")).toBe("/a?x=1");
    expect(resolveURL("/a", "b", "c")).toBe("/a/b/c");
    expect(resolveURL("/a", "?x=1")).toBe("/a?x=1");
    expect(resolveURL("/a", "#h")).toBe("/a#h");
    expect(resolveURL("/a#old", "#h")).toBe("/a#h");
    expect(resolveURL("/a#old", "b#")).toBe("/a/b#old");
    expect(resolveURL("/a#old", "b#new")).toBe("/a/b#new");
    expect(resolveURL("/a?x=1", "b?")).toBe("/a/b?x=1");
    expect(resolveURL("/a?", "b?y=2")).toBe("/a/b?y=2");
    expect(resolveURL("/a?x=1", "b?y=2")).toBe("/a/b?x=1&y=2");
    expect(resolveURL("/a?x=1", "b?x=2")).toBe("/a/b?x=2");
    expect(resolveURL("http://foo.com", "b")).toBe("http://foo.com/b");
    expect(resolveURL(undefined, "b")).toBe("/b");
    expect(resolveURL()).toBe("");
    expect(() => resolveURL(1 as any)).toThrow(TypeError);
  });
  it("withFragment / withoutFragment", () => {
    expect(withFragment("/a#x", "")).toBe("/a#x");
    expect(withFragment("/a#x", "#")).toBe("/a#x");
    expect(withFragment("/a#x", "y")).toBe("/a#y");
    expect(withFragment("/a", "y z")).toBe("/a#y%20z");
    expect(withoutFragment("/a#x")).toBe("/a");
  });
});
