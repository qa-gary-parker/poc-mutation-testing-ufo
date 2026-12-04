import { describe, expect, test } from "vitest";
import {
  $URL,
  createURL,
  encodeHost,
  encodeQueryValue,
  filterQuery,
  hasProtocol,
  isEmptyURL,
  isScriptProtocol,
  joinRelativeURL,
  parseAuth,
  parseHost,
  parsePath,
  parseQuery,
  parseURL,
  resolveURL,
  stringifyParsedURL,
  withBase,
  withFragment,
  withLeadingSlash,
  withoutBase,
  withoutLeadingSlash,
  withoutProtocol,
  withoutTrailingSlash,
  withTrailingSlash,
} from "../src";

describe("encoding", () => {
  test("backtick kept in query value", () => {
    expect(encodeQueryValue("a`b^c")).toBe("a`b^c");
  });
  test("encodeHost default", () => {
    expect(encodeHost()).toBe("");
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
  });
});

describe("parseURL", () => {
  test("special protocols", () => {
    expect(parseURL("  javascript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "javascript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL("data:").pathname).toBe("");
    expect(parseURL("\0blob:x").protocol).toBe("blob:");
    expect(parseURL("foo data:x").protocol).not.toBe("data:");
  });
  test("leading whitespace before protocol", () => {
    const p = parseURL("  http://foo.com/x");
    expect(p.protocol).toBe("http:");
    expect(p.host).toBe("foo.com");
    expect(parseURL("ab cd://foo.com/x").protocol).toBe("");
  });
  test("protocol relative", () => {
    const p = parseURL("//foo.com/bar");
    expect(p.protocol).toBe("");
    expect(p.host).toBe("foo.com");
    expect(stringifyParsedURL(p)).toBe("//foo.com/bar");
    expect(stringifyParsedURL(parseURL("http://foo.com/bar"))).toBe(
      "http://foo.com/bar",
    );
  });
  test("host without path/search/hash", () => {
    expect(parseURL("http://foo.com")).toMatchObject({
      host: "foo.com",
      pathname: "",
      search: "",
      hash: "",
    });
    expect(parseURL("http://foo.com?a=1")).toMatchObject({
      host: "foo.com",
      search: "?a=1",
    });
    expect(parseURL("http://foo.com#h")).toMatchObject({
      host: "foo.com",
      hash: "#h",
    });
  });
  test("auth", () => {
    expect(parseURL("http://u:p@foo.com/x").auth).toBe("u:p");
    expect(parseURL("http://foo.com/x").auth).toBe("");
  });
  test("defaultProto", () => {
    expect(parseURL("foo.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/x",
    });
  });
  test("no match yields empties", () => {
    expect(parseURL("")).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("/a?b#c")).toEqual({
      pathname: "/a",
      search: "?b",
      hash: "#c",
    });
  });
  test("parseAuth / parseHost defaults", () => {
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseAuth("a:b")).toEqual({ username: "a", password: "b" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(parseHost("foo.com:80")).toEqual({
      hostname: "foo.com",
      port: "80",
    });
  });
  test("stringify defaults", () => {
    expect(stringifyParsedURL({})).toBe("");
  });
});

describe("parseQuery", () => {
  test("leading ? only stripped once and only if first", () => {
    expect(parseQuery("?a=1")).toEqual({ a: "1" });
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect({ ...parseQuery("??a=1") }).toEqual({ "?a": "1" });
    expect({ ...parseQuery("x?a=1") }).toEqual({ "x?a": "1" });
  });
  test("empty and key-only", () => {
    expect({ ...parseQuery("") }).toEqual({});
    expect({ ...parseQuery("&&") }).toEqual({});
    expect({ ...parseQuery("a") }).toEqual({ a: "" });
    expect({ ...parseQuery("a=") }).toEqual({ a: "" });
    expect({ ...parseQuery("=a") }).toEqual({ a: "" });
    expect({ ...parseQuery("a&b=1") }).toEqual({ a: "", b: "1" });
    expect({ ...parseQuery("a=&b") }).toEqual({ a: "", b: "" });
  });
  test("ignores __proto__ and constructor", () => {
    expect({ ...parseQuery("__proto__=1&a=2") }).toEqual({ a: "2" });
    expect({ ...parseQuery("constructor=1&a=2") }).toEqual({ a: "2" });
    expect({ ...parseQuery("__proto__") }).toEqual({});
    expect({ ...parseQuery("constructor") }).toEqual({});
    expect({ ...parseQuery("%5F%5Fproto%5F%5F=1") }).toEqual({});
    expect({ ...parseQuery("constructors=1&_proto__=2") }).toEqual({
      constructors: "1",
      _proto__: "2",
    });
    expect(Object.keys(parseQuery("__proto__=x&constructor=y"))).toEqual([]);
  });
  test("repeated keys", () => {
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
  });
});

describe("utils", () => {
  test("hasProtocol regexes", () => {
    expect(hasProtocol("http://a", { strict: true })).toBe(true);
    expect(hasProtocol("http:/a", { strict: true })).toBe(true);
    expect(hasProtocol("http:a", { strict: true })).toBe(false);
    expect(hasProtocol("  http://a", { strict: true })).toBe(true);
    expect(hasProtocol("/x/http://a", { strict: true })).toBe(false);
    expect(hasProtocol("/x/http://a")).toBe(false);
    expect(hasProtocol("a/b//c", { strict: true })).toBe(false);
    expect(hasProtocol("//a", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("/ / a", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("a//b", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("/a//b", { acceptRelative: true })).toBe(false);
    expect(hasProtocol("//", { acceptRelative: true })).toBe(false);
  });
  test("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" \0DATA:")).toBe(true);
    expect(isScriptProtocol("data:x")).toBe(false);
    expect(isScriptProtocol("xdata:")).toBe(false);
    expect(isScriptProtocol("x data:")).toBe(false);
    expect(isScriptProtocol("http:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol(undefined)).toBe(false);
  });
  test("trailing slash", () => {
    expect(withoutTrailingSlash("/a?b=1", true)).toBe("/a?b=1");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/a/?b=1/", true)).toBe("/a?b=1/");
    expect(withoutTrailingSlash("/a/?b=1?c", true)).toBe("/a?b=1?c");
    expect(withoutTrailingSlash("/?b", true)).toBe("/?b");
    expect(withoutTrailingSlash("/#h", true)).toBe("/#h");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a#h/", true)).toBe("/a#h/");
    expect(withoutTrailingSlash("/a?b/", true)).toBe("/a?b/");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("/a/?b", true)).toBe("/a/?b");
    expect(withTrailingSlash("/a?b=1", true)).toBe("/a/?b=1");
    expect(withTrailingSlash("/a?b=1?c", true)).toBe("/a/?b=1?c");
    expect(withTrailingSlash("/a?b=1#h", true)).toBe("/a/?b=1#h");
    expect(withTrailingSlash("/a", true)).toBe("/a/");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash()).toBe("/");
  });
  test("leading slash", () => {
    expect(withoutLeadingSlash("/")).toBe("/");
    expect(withoutLeadingSlash("")).toBe("/");
    expect(withoutLeadingSlash()).toBe("/");
    expect(withoutLeadingSlash("/a")).toBe("a");
    expect(withLeadingSlash()).toBe("/");
    expect(withLeadingSlash("a")).toBe("/a");
  });
  test("withBase / withoutBase", () => {
    expect(withBase("/foo?x=1", "/foo")).toBe("/foo?x=1");
    expect(withBase("/foo-bar", "/foo")).toBe("/foo/foo-bar");
    expect(withBase("/foo", "/foo")).toBe("/foo");
    expect(withBase("/bar", "")).toBe("/bar");
    expect(withBase("/bar", "/")).toBe("/bar");
    expect(withoutBase("/foo/bar", "")).toBe("/foo/bar");
    expect(withoutBase("/foo/bar", "/")).toBe("/foo/bar");
    expect(withoutBase("/foo//evil.com", "/foo")).toBe("/evil.com");
    expect(withoutBase("/foo///evil.com/a", "/foo")).toBe("/evil.com/a");
    expect(withoutBase("/foo/bar//x", "/foo")).toBe("/bar//x");
    expect(withoutBase("/foo?a=1", "/foo")).toBe("/?a=1");
  });
  test("filterQuery", () => {
    expect(filterQuery("/foo", () => false)).toBe("/foo");
    expect(filterQuery("/foo#a?b", () => false)).toBe("/foo#a?b");
    expect(filterQuery("/foo?a=1&b=2", (k) => k !== "a")).toBe("/foo?b=2");
  });
  test("isEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isEmptyURL("a")).toBe(false);
  });
  test("joinRelativeURL", () => {
    expect(joinRelativeURL("/", "a")).toBe("/a");
    expect(joinRelativeURL("a", "/", "b")).toBe("a/b");
    expect(joinRelativeURL("a", "", "b")).toBe("a/b");
    expect(joinRelativeURL("http://a.com", "..", "b")).toBe("http://a.com/b");
    expect(joinRelativeURL("http://a.com/b", "c")).toBe("http://a.com/b/c");
    expect(joinRelativeURL("a/b", "..", "..", "..", "..", "c")).toBe("../c");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("x./a", "b")).toBe("x./a/b");
    expect(joinRelativeURL("a:/b")).toBe("a:/b");
  });
  test("withoutProtocol", () => {
    expect(withoutProtocol("http://a.com")).toBe("a.com");
    expect(withoutProtocol("//a.com")).toBe("a.com");
  });
  test("resolveURL", () => {
    expect(resolveURL("http://a.com", "")).toBe("http://a.com");
    expect(resolveURL("http://a.com", "/")).toBe("http://a.com");
    expect(resolveURL("http://a.com/x?a=1", "/", "")).toBe(
      "http://a.com/x?a=1",
    );
    expect(resolveURL("http://a.com/x", "?q=1")).toBe("http://a.com/x?q=1");
    expect(resolveURL("http://a.com/x", "#h")).toBe("http://a.com/x#h");
    expect(resolveURL("http://a.com/x#old", "#")).toBe("http://a.com/x#old");
    expect(resolveURL("http://a.com/x#old", "y#new")).toBe(
      "http://a.com/x/y#new",
    );
    expect(resolveURL("http://a.com/x?a=1", "?")).toBe("http://a.com/x?a=1");
    expect(resolveURL("http://a.com/x?", "?b=2")).toBe("http://a.com/x?b=2");
    expect(resolveURL("http://a.com/x?a=1", "?b=2")).toBe(
      "http://a.com/x?a=1&b=2",
    );
    expect(resolveURL("http://a.com/x?a=1", "y?a=2")).toBe(
      "http://a.com/x/y?a=2",
    );
    expect(resolveURL("http://a.com/x?__proto__=1", "?constructor=1")).toBe(
      "http://a.com/x",
    );
    expect(resolveURL(undefined, "a")).toBe("/a");
    expect(resolveURL(undefined)).toBe("");
    expect(() => resolveURL(1 as any, "a")).toThrow(TypeError);
  });
  test("withFragment", () => {
    expect(withFragment("/a#x", "")).toBe("/a#x");
    expect(withFragment("/a#x", "#")).toBe("/a#x");
    expect(withFragment("/a#x", "y z")).toBe("/a#y%20z");
    expect(withFragment("/a", "b")).toBe("/a#b");
  });
});

describe("$URL", () => {
  test("empty / defaults", () => {
    const u = new $URL();
    expect(u.href).toBe("");
    expect(u.origin).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.username).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.search).toBe("");
    expect(u.hasProtocol).toBe(0);
    expect(u.hostname).toBe("");
  });
  test("createURL", () => {
    const u = createURL("http://u:p%40@foo.com:81/a b?x=1&x=2&y=%7B#h");
    expect(u).toBeInstanceOf($URL);
    expect(String(u)).toBe(u.href);
    expect(JSON.stringify(u)).toBe(JSON.stringify(u.href));
    expect(u.port).toBe("81");
    expect(u.password).toBe("p@");
    expect(u.encodedAuth).toBe("u:p%40");
    expect(u.href.startsWith("http://u:p%40@foo.com:81/a%20b?x=1&x=2")).toBe(
      true,
    );
  });
  test("auth without password", () => {
    expect(createURL("http://u@foo.com").encodedAuth).toBe("u");
    expect(createURL("http://u@foo.com").href).toBe("http://u@foo.com");
  });
  test("isAbsolute / href", () => {
    expect(createURL("/a/b").isAbsolute).toBe(true);
    expect(createURL("a/b").isAbsolute).toBe(false);
    expect(createURL("a/b").href).toBe("a/b");
    expect(createURL("/a/b?x=1").href).toBe("/a/b?x=1");
    expect(createURL("//foo.com/a").href).toBe("/a");
    expect(createURL("http://foo.com").origin).toBe("http://foo.com");
    expect(createURL("//foo.com").origin).toBe("foo.com");
  });
  test("searchParams", () => {
    const u = createURL("/a?x=1&x=2&y=3");
    u.query.z = 5;
    u.query.o = { a: 1 };
    const p = u.searchParams;
    expect(p.getAll("x")).toEqual(["1", "2"]);
    expect(p.get("y")).toBe("3");
    expect(p.get("z")).toBe("5");
    expect(p.get("o")).toBe('{"a":1}');
  });
  test("append", () => {
    const u = createURL("http://foo.com/a?x=1#h");
    u.append(createURL("/b?y=2"));
    expect(u.href).toBe("http://foo.com/a/b?x=1&y=2#h");
    u.append(createURL("#n"));
    expect(u.hash).toBe("#n");
    expect(u.pathname).toBe("/a/b");
    u.append(createURL(""));
    expect(u.hash).toBe("#n");
    expect(u.pathname).toBe("/a/b");
    expect(() => u.append(createURL("http://x.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
});
