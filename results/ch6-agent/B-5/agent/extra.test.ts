import { describe, it, expect } from "vitest";
import {
  encodeQueryValue, encodeHost, parseURL, parsePath, parseAuth, parseHost,
  stringifyParsedURL, parseFilename, parseQuery, createURL, $URL,
  hasProtocol, isScriptProtocol, withoutTrailingSlash, withTrailingSlash,
  withBase, withoutBase, filterQuery, isEmptyURL, joinURL, joinRelativeURL,
  resolveURL, withFragment, withoutFragment, withQuery, withoutProtocol,
} from "../src";

const PR = Symbol.for("ufo:protocolRelative");

describe("encoding", () => {
  it("keeps backticks and defaults host", () => {
    expect(encodeQueryValue("a`b")).toBe("a`b");
    expect(encodeHost()).toBe("");
  });
});

describe("parseURL", () => {
  it("defaults", () => {
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
    expect(parseHost()).toEqual({ hostname: "", port: undefined });
    expect(stringifyParsedURL({})).toBe("");
    expect(parseFilename()).toBeUndefined();
  });
  it("special protocols", () => {
    expect(parseURL("  JavaScript:alert(1)")).toEqual({
      protocol: "javascript:", pathname: "alert(1)", href: "JavaScript:alert(1)",
      auth: "", host: "", search: "", hash: "",
    });
    expect(parseURL("data:")).toMatchObject({ protocol: "data:", pathname: "" });
    expect(parseURL("foo.com/data:x").protocol).toBeUndefined();
  });
  it("default protocol", () => {
    expect(parseURL("foo.com/a?b#c", "https://")).toEqual({
      protocol: "https:", auth: "", host: "foo.com", pathname: "/a", search: "?b", hash: "#c",
      [PR]: false,
    });
  });
  it("protocol/host/auth", () => {
    expect(parseURL("  http://u:p@Host.com:80/p")).toMatchObject({
      protocol: "http:", auth: "u:p", host: "Host.com:80", pathname: "/p",
    });
    expect(parseURL("//host")).toMatchObject({ protocol: "", host: "host", pathname: "", search: "", hash: "" });
    expect(parseURL("//host")[PR]).toBe(true);
    expect(parseURL("http://host")[PR]).toBe(false);
    expect(parseURL("http://host?q#h")).toMatchObject({ host: "host", pathname: "", search: "?q", hash: "#h" });
    expect(parseURL("http://host#h")).toMatchObject({ host: "host", pathname: "", hash: "#h" });
    expect(parseURL("http://")).toMatchObject({ host: "", pathname: "" });
    expect(parseURL("file:///C:/x")).toMatchObject({ pathname: "C:/x" });
    expect(parseURL("http:\\\\h\\p")).toMatchObject({ host: "h", pathname: "/p" });
  });
  it("stringify", () => {
    expect(stringifyParsedURL({ pathname: "/a", search: "q=1", hash: "#h", host: "h", auth: "u", protocol: "http:" }))
      .toBe("http://u@h/a?q=1#h");
    expect(stringifyParsedURL({ pathname: "/a", search: "?q" })).toBe("/a?q");
    expect(stringifyParsedURL({ host: "h" })).toBe("h");
  });
});

describe("parseQuery", () => {
  it("edge cases", () => {
    expect(parseQuery()).toEqual({});
    expect(parseQuery("a=1")).toEqual({ a: "1" });
    expect(parseQuery("?a=1")).toEqual({ a: "1" });
    expect(parseQuery("??a=1")).toEqual({ "?a": "1" });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(parseQuery("&&a=1&")).toEqual({ a: "1" });
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
    expect(Object.keys(parseQuery("__proto__=1&constructor=2&x=3&__proto__=4"))).toEqual(["x"]);
    expect(Object.keys(parseQuery("__proto__"))).toEqual([]);
    expect(Object.keys(parseQuery("constructor"))).toEqual([]);
    expect(Object.keys(parseQuery("x__proto__&constructors"))).toEqual(["x__proto__", "constructors"]);
  });
  it("does not pollute", () => {
    parseQuery("__proto__[polluted]=1");
    expect(({} as any).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(parseQuery("a=1"))).toBeNull();
  });
});

describe("$URL", () => {
  it("defaults and getters", () => {
    const e = createURL("");
    expect(e.protocol).toBe("");
    expect(e.host).toBe("");
    expect(e.auth).toBe("");
    expect(e.pathname).toBe("");
    expect(e.hash).toBe("");
    expect(e.search).toBe("");
    expect(e.port).toBe("");
    expect(e.password).toBe("");
    expect(e.encodedAuth).toBe("");
    expect(e.origin).toBe("");
    expect(e.href).toBe("");
    expect(new $URL().href).toBe("");
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
  it("full url", () => {
    const u = createURL("http://us er:pa:ss@host.com:8080/a b?x=1&y=2#h h");
    expect(u.username).toBe("us er");
    expect(u.password).toBe("pa");
    expect(u.port).toBe("8080");
    expect(u.hostname).toBe("host.com");
    expect(u.search).toBe("?x=1&y=2");
    expect(u.origin).toBe("http://host.com:8080");
    expect(u.encodedAuth).toBe("us%20er:pa");
    expect(u.href).toBe("http://us%20er:pa@host.com:8080/a%20b?x=1&y=2#h%20h");
    expect(u.toString()).toBe(u.href);
    expect(createURL("http://u@h/").encodedAuth).toBe("u");
  });
  it("isAbsolute and href", () => {
    expect(createURL("/a").isAbsolute).toBe(true);
    expect(createURL("a/b").isAbsolute).toBe(false);
    expect(createURL("a/b").href).toBe("a/b");
    expect(createURL("//h/a").href).toBe("/a");
    const abs = createURL("http://h");
    abs.pathname = "/x";
    expect(abs.href).toBe("http://h/x");
  });
  it("searchParams", () => {
    const u = createURL("/?a=1&a=2&b=x");
    expect(u.searchParams.getAll("a")).toEqual(["1", "2"]);
    u.query.o = { k: 1 };
    u.query.n = 5;
    expect(u.searchParams.get("b")).toBe("x");
    expect(u.searchParams.get("o")).toBe('{"k":1}');
    expect(u.searchParams.get("n")).toBe("5");
  });
  it("append", () => {
    const u = createURL("http://h/a?x=1#old");
    u.append(createURL("b?y=2#new"));
    expect(u.href).toBe("http://h/a/b?x=1&y=2#new");
    const v = createURL("http://h/a#keep");
    v.append(createURL("?y=2"));
    expect(v.pathname).toBe("/a");
    expect(v.hash).toBe("#keep");
    expect(v.query).toEqual({ y: "2" });
    expect(() => v.append(createURL("http://x"))).toThrow("Cannot append a URL with protocol");
  });
});

describe("utils", () => {
  it("hasProtocol regexes", () => {
    expect(hasProtocol("  http://x", { strict: true })).toBe(true);
    expect(hasProtocol("a/http://x", { strict: true })).toBe(false);
    expect(hasProtocol("http:/x", { strict: true })).toBe(true);
    expect(hasProtocol("http:\\\\x", { strict: true })).toBe(true);
    expect(hasProtocol("http:x", { strict: true })).toBe(false);
    expect(hasProtocol("a/b//x", true)).toBe(false);
    expect(hasProtocol("a///b", true)).toBe(false);
    expect(hasProtocol("//x", true)).toBe(true);
    expect(hasProtocol("/ /x", true)).toBe(true);
    expect(hasProtocol("//", true)).toBe(false);
    expect(hasProtocol("x//y", true)).toBe(false);
  });
  it("isScriptProtocol", () => {
    expect(isScriptProtocol("javascript:")).toBe(true);
    expect(isScriptProtocol(" \0DATA:")).toBe(true);
    expect(isScriptProtocol("x javascript:")).toBe(false);
    expect(isScriptProtocol("javascript:x")).toBe(false);
    expect(isScriptProtocol("javascript")).toBe(false);
    expect(isScriptProtocol("http:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  it("trailing slash", () => {
    expect(withoutTrailingSlash("/a/b?x=/#h", true)).toBe("/a/b?x=/#h");
    expect(withoutTrailingSlash("/a/?x#h", true)).toBe("/a?x#h");
    expect(withoutTrailingSlash("/a/#h", true)).toBe("/a#h");
    expect(withoutTrailingSlash("/a?x=1", true)).toBe("/a?x=1");
    expect(withoutTrailingSlash("/a/?x=1?y", true)).toBe("/a?x=1?y");
    expect(withoutTrailingSlash("", true)).toBe("/");
    expect(withoutTrailingSlash("/?a", true)).toBe("/?a");
    expect(withTrailingSlash("/a?x=1?y", true)).toBe("/a/?x=1?y");
    expect(withTrailingSlash("/a?x#h", true)).toBe("/a/?x#h");
    expect(withTrailingSlash("", true)).toBe("/");
    expect(withTrailingSlash("#h", true)).toBe("#h");
    expect(withTrailingSlash("/a/?x", true)).toBe("/a/?x");
  });
  it("base", () => {
    expect(withBase("/a", "")).toBe("/a");
    expect(withBase("/a", "/")).toBe("/a");
    expect(withBase("/admin?x=1", "/admin")).toBe("/admin?x=1");
    expect(withBase("/admin-x", "/admin")).toBe("/admin/admin-x");
    expect(withoutBase("/a", "")).toBe("/a");
    expect(withoutBase("/a/b", "/")).toBe("/a/b");
    expect(withoutBase("/a?x", "/a")).toBe("/?x");
    expect(withoutBase("/a//b", "/a")).toBe("/b");
    expect(withoutBase("/ab", "/a")).toBe("/ab");
    expect(withoutBase("/a///evil.com", "/a")).toBe("/evil.com");
  });
  it("filterQuery / withQuery", () => {
    expect(filterQuery("/a", () => false)).toBe("/a");
    expect(filterQuery("/a?x=1&y=2", (k) => k === "x")).toBe("/a?x=1");
    expect(filterQuery("/a?x=1", () => false)).toBe("/a");
    expect(withQuery("/a?x=1", { y: "2" })).toBe("/a?x=1&y=2");
  });
  it("isEmptyURL & joinURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(joinURL("a", "/", "", "b")).toBe("a/b");
    expect(joinURL("", "/", "b")).toBe("b");
    expect(joinURL("/", "/")).toBe("/");
    expect(joinURL("a", "./b", "/c")).toBe("a/b/c");
    expect(joinURL("a", "x./b")).toBe("a/x./b");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/a", "/", "b")).toBe("/a/b");
    expect(joinRelativeURL("/", "/")).toBe("/");
    expect(joinRelativeURL("http://x", "..", "a")).toBe("http://x/a");
    expect(joinRelativeURL("a", "..", "..", "b")).toBe("b");
    expect(joinRelativeURL("a:/", "b")).toBe("a:/b");
    expect(joinRelativeURL("http://a", "b")).toBe("http://a/b");
    expect(joinRelativeURL("x", "a:/b/c")).toBe("x/a:/b/c");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("a./b")).toBe("a./b");
  });
  it("protocol", () => {
    expect(withoutProtocol("http://a")).toBe("a");
    expect(withoutProtocol("//a")).toBe("a");
  });
  it("resolveURL", () => {
    expect(resolveURL("/a", "", "/")).toBe("/a");
    expect(resolveURL(undefined)).toBe("");
    expect(resolveURL("/a", "b")).toBe("/a/b");
    expect(resolveURL("/a?x=1", "?y=2")).toBe("/a?x=1&y=2");
    expect(resolveURL("/a?x=1", "b")).toBe("/a/b?x=1");
    expect(resolveURL("/a?x=1", "b?")).toBe("/a/b?x=1");
    expect(resolveURL("/a?", "?y=2")).toBe("/a?y=2");
    expect(resolveURL("/a", "?")).toBe("/a");
    expect(resolveURL("/a?x=1", "?")).toBe("/a?x=1");
    expect(resolveURL("/a#h", "?y")).toBe("/a?y#h");
    expect(resolveURL("/a#h", "b#g")).toBe("/a/b#g");
    expect(resolveURL("/a#h", "b#")).toBe("/a/b#h");
    expect(resolveURL("/a#h", "#")).toBe("/a#h");
    expect(resolveURL("/a", "#g")).toBe("/a#g");
    expect(() => resolveURL(1 as any)).toThrow(TypeError);
  });
  it("fragments", () => {
    expect(withFragment("/a#x", "")).toBe("/a#x");
    expect(withFragment("/a#x", "#")).toBe("/a#x");
    expect(withFragment("/a", "h")).toBe("/a#h");
    expect(withFragment("/a#x", "h")).toBe("/a#h");
    expect(withoutFragment("/a?q#h")).toBe("/a?q");
  });
});
