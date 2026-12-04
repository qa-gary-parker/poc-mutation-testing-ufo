import { describe, expect, it } from "vitest";
import {
  $URL,
  createURL,
  decode,
  decodePath,
  decodeQueryKey,
  decodeQueryValue,
  encodeHost,
  encodeQueryItem,
  encodeQueryKey,
  encodeQueryValue,
  filterQuery,
  getQuery,
  hasProtocol,
  isEmptyURL,
  isEqual,
  isNonEmptyURL,
  isRelative,
  isSamePath,
  isScriptProtocol,
  joinRelativeURL,
  joinURL,
  normalizeURL,
  parseAuth,
  parseFilename,
  parseHost,
  parsePath,
  parseQuery,
  parseURL,
  resolveURL,
  stringifyParsedURL,
  stringifyQuery,
  withBase,
  withFragment,
  withHttp,
  withHttps,
  withoutBase,
  withoutFragment,
  withoutHost,
  withoutProtocol,
  withProtocol,
  withQuery,
} from "../src";

describe("parseQuery", () => {
  it("handles leading ?, empty, and bare keys", () => {
    expect({ ...parseQuery("?a=1&b") }).toEqual({ a: "1", b: "" });
    expect({ ...parseQuery("") }).toEqual({});
    expect({ ...parseQuery("&&") }).toEqual({});
  });
  it("collects repeated keys into arrays", () => {
    expect({ ...parseQuery("a=1&a=2&a=3") }).toEqual({ a: ["1", "2", "3"] });
  });
  it("decodes + as space and percent escapes", () => {
    expect({ ...parseQuery("a+b=c+d%26e") }).toEqual({ "a b": "c d&e" });
  });
  it("keeps '=' inside value", () => {
    expect({ ...parseQuery("a=b=c") }).toEqual({ a: "b=c" });
  });
  it("ignores prototype-polluting keys", () => {
    const q = parseQuery("__proto__=x&constructor=y&ok=1");
    expect({ ...q }).toEqual({ ok: "1" });
  });
  it("returns prototype-less object", () => {
    expect(Object.getPrototypeOf(parseQuery("a=1"))).toBeNull();
  });
  it("keeps malformed escapes verbatim", () => {
    expect({ ...parseQuery("a=%E0%A4%A") }).toEqual({ a: "%E0%A4%A" });
  });
});

describe("stringifyQuery / encodeQueryItem", () => {
  it("skips undefined, keeps null as bare key", () => {
    expect(stringifyQuery({ a: undefined, b: null, c: 1 })).toBe("b&c=1");
  });
  it("encodes booleans and numbers", () => {
    expect(stringifyQuery({ t: true, f: false, z: 0 })).toBe("t=true&f=false&z=0");
  });
  it("empty string value yields bare key", () => {
    expect(encodeQueryItem("a", "")).toBe("a");
  });
  it("arrays repeat the key", () => {
    expect(stringifyQuery({ a: [1, "x y", true] })).toBe("a=1&a=x+y&a=true");
  });
  it("empty array yields nothing", () => {
    expect(stringifyQuery({ a: [], b: 1 })).toBe("b=1");
  });
  it("encodes special characters in key and value", () => {
    expect(encodeQueryKey("a b&c=d")).toBe("a+b%26c%3Dd");
    expect(encodeQueryValue("a+b&c=d#/")).toBe("a%2Bb%26c=d%23%2F");
  });
  it("roundtrips", () => {
    const q = { "a b": ["x&y", "z"], c: "1+1" };
    expect({ ...parseQuery(stringifyQuery(q)) }).toEqual(q);
  });
});

describe("decode helpers", () => {
  it("decode tolerates invalid input and numbers", () => {
    expect(decode("%")).toBe("%");
    expect(decode(12)).toBe("12");
    expect(decode()).toBe("");
  });
  it("decodePath keeps encoded slashes encoded", () => {
    expect(decodePath("/a%2Fb%20c")).toBe("/a%2Fb c");
    expect(decodePath("/a%2fb")).toBe("/a%2Fb");
  });
  it("decodeQuery* treat + as space", () => {
    expect(decodeQueryKey("a+b")).toBe("a b");
    expect(decodeQueryValue("a+b%2B")).toBe("a b+");
  });
  it("encodeHost punycodes unicode hosts", () => {
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
    expect(encodeHost("example.com")).toBe("example.com");
    expect(encodeHost()).toBe("");
  });
});

describe("parseURL", () => {
  it("parses full URL", () => {
    expect(parseURL("https://user:pw@Example.com:8080/a/b?x=1#h")).toMatchObject({
      protocol: "https:",
      auth: "user:pw",
      host: "Example.com:8080",
      pathname: "/a/b",
      search: "?x=1",
      hash: "#h",
    });
  });
  it("lowercases protocol", () => {
    expect(parseURL("HTTPS://a.com").protocol).toBe("https:");
  });
  it("treats backslashes as slashes", () => {
    expect(parseURL("https:\\\\a.com\\p").host).toBe("a.com");
    expect(parseURL("https:\\\\a.com\\p").pathname).toBe("/p");
  });
  it("handles special script protocols", () => {
    expect(parseURL("  JavaScript:alert(1)")).toMatchObject({
      protocol: "javascript:",
      pathname: "alert(1)",
      host: "",
    });
    expect(parseURL("data:text/plain,hi").protocol).toBe("data:");
  });
  it("uses defaultProto for protocol-less input", () => {
    expect(parseURL("example.com/x", "https://")).toMatchObject({
      protocol: "https:",
      host: "example.com",
      pathname: "/x",
    });
  });
  it("parses relative paths", () => {
    expect(parseURL("/a?b#c")).toEqual({ pathname: "/a", search: "?b", hash: "#c" });
  });
  it("strips leading slash before windows drive letter in file: URLs", () => {
    expect(parseURL("file:///C:/dir/f.txt").pathname).toBe("C:/dir/f.txt");
    expect(parseURL("file:///dir/f.txt").pathname).toBe("/dir/f.txt");
  });
  it("protocol-relative roundtrips", () => {
    expect(stringifyParsedURL(parseURL("//a.com/p?q#h"))).toBe("//a.com/p?q#h");
  });
});

describe("parsePath / parseAuth / parseHost / parseFilename", () => {
  it("parsePath splits parts", () => {
    expect(parsePath("/a?b=1#c?d")).toEqual({ pathname: "/a", search: "?b=1", hash: "#c?d" });
    expect(parsePath("")).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("#h?x")).toEqual({ pathname: "", search: "", hash: "#h?x" });
  });
  it("parseAuth decodes", () => {
    expect(parseAuth("u%40x:p%3Aw")).toEqual({ username: "u@x", password: "p:w" });
    expect(parseAuth("user")).toEqual({ username: "user", password: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });
  it("parseHost splits port", () => {
    expect(parseHost("a.com:80")).toEqual({ hostname: "a.com", port: "80" });
    expect(parseHost("a.com")).toEqual({ hostname: "a.com", port: undefined });
    expect(parseHost("a.com:")).toEqual({ hostname: "a.com", port: undefined });
  });
  it("parseFilename", () => {
    expect(parseFilename("/a/b/c.txt")).toBe("c.txt");
    expect(parseFilename("/a/b/c")).toBe("c");
    expect(parseFilename("/a/b/c", { strict: true })).toBeUndefined();
    expect(parseFilename("http://x.com/a/f.js?x=1#h", { strict: true })).toBe("f.js");
    expect(parseFilename("")).toBeUndefined();
    expect(parseFilename("/a/")).toBeUndefined();
  });
});

describe("stringifyParsedURL", () => {
  it("adds ? to search and omits missing parts", () => {
    expect(stringifyParsedURL({ pathname: "/a", search: "x=1" })).toBe("/a?x=1");
    expect(stringifyParsedURL({ pathname: "/a", search: "?x=1" })).toBe("/a?x=1");
    expect(stringifyParsedURL({})).toBe("");
  });
  it("assembles auth and protocol", () => {
    expect(
      stringifyParsedURL({ protocol: "http:", auth: "u:p", host: "h", pathname: "/", search: "", hash: "#x" }),
    ).toBe("http://u:p@h/#x");
  });
});

describe("protocol utilities", () => {
  it("hasProtocol variants", () => {
    expect(hasProtocol("http://a")).toBe(true);
    expect(hasProtocol("//a")).toBe(false);
    expect(hasProtocol("//a", { acceptRelative: true })).toBe(true);
    expect(hasProtocol("//a", true)).toBe(true);
    expect(hasProtocol("mailto:a@b.c")).toBe(true);
    expect(hasProtocol("mailto:a@b.c", { strict: true })).toBe(false);
    expect(hasProtocol("a:/x")).toBe(false);
    expect(hasProtocol("/path")).toBe(false);
    expect(hasProtocol("")).toBe(false);
  });
  it("isScriptProtocol", () => {
    for (const p of ["javascript:", "data:", "blob:", "vbscript:", " JAVASCRIPT:", "\0data:"]) {
      expect(isScriptProtocol(p)).toBe(true);
    }
    expect(isScriptProtocol("https:")).toBe(false);
    expect(isScriptProtocol("")).toBe(false);
    expect(isScriptProtocol()).toBe(false);
  });
  it("withProtocol / withHttp / withHttps / withoutProtocol", () => {
    expect(withHttp("https://a.com")).toBe("http://a.com");
    expect(withHttps("http://a.com/x")).toBe("https://a.com/x");
    expect(withHttps("a.com")).toBe("https://a.com");
    expect(withHttps("//a.com")).toBe("https://a.com");
    expect(withProtocol("ftp://a.com", "sftp://")).toBe("sftp://a.com");
    expect(withoutProtocol("https://a.com/x")).toBe("a.com/x");
    expect(withoutProtocol("a.com")).toBe("a.com");
  });
  it("isRelative", () => {
    expect(isRelative("./a")).toBe(true);
    expect(isRelative("../a")).toBe(true);
    expect(isRelative("/a")).toBe(false);
    expect(isRelative("a")).toBe(false);
    expect(isRelative(".a")).toBe(false);
  });
  it("isEmptyURL / isNonEmptyURL", () => {
    expect(isEmptyURL("")).toBe(true);
    expect(isEmptyURL("/")).toBe(true);
    expect(isEmptyURL("/a")).toBe(false);
    expect(isNonEmptyURL("/a")).toBeTruthy();
    expect(isNonEmptyURL("/")).toBeFalsy();
    expect(isNonEmptyURL("")).toBeFalsy();
  });
});

describe("withBase / withoutBase", () => {
  it("withBase", () => {
    expect(withBase("/x", "/base")).toBe("/base/x");
    expect(withBase("/base/x", "/base/")).toBe("/base/x");
    expect(withBase("/base", "/base")).toBe("/base");
    expect(withBase("/base?q=1", "/base")).toBe("/base?q=1");
    expect(withBase("/base-other", "/base")).toBe("/base/base-other");
    expect(withBase("https://a.com/x", "/base")).toBe("https://a.com/x");
    expect(withBase("/x", "")).toBe("/x");
    expect(withBase("/x", "/")).toBe("/x");
  });
  it("withoutBase", () => {
    expect(withoutBase("/base/x", "/base")).toBe("/x");
    expect(withoutBase("/base", "/base")).toBe("/");
    expect(withoutBase("/base?q=1", "/base")).toBe("/?q=1");
    expect(withoutBase("/base-other", "/base")).toBe("/base-other");
    expect(withoutBase("/other", "/base")).toBe("/other");
    expect(withoutBase("/x", "")).toBe("/x");
    expect(withoutBase("/x", "/")).toBe("/x");
  });
  it("withoutBase never yields protocol-relative URL", () => {
    expect(withoutBase("/legacy//evil.com", "/legacy")).toBe("/evil.com");
    expect(withoutBase("/legacy///evil.com", "/legacy/")).toBe("/evil.com");
  });
});

describe("query helpers on URLs", () => {
  it("withQuery merges and overrides", () => {
    expect(withQuery("/p?a=1&b=2", { b: 3, c: "x y" })).toBe("/p?a=1&b=3&c=x+y");
    expect(withQuery("/p?a=1", { a: undefined })).toBe("/p");
    expect(withQuery("/p?a=1", { a: null })).toBe("/p?a");
    expect(withQuery("/p?a=1", { a: [1, 2] })).toBe("/p?a=1&a=2");
    expect(withQuery("http://h/p#x", { a: 1 })).toBe("http://h/p?a=1#x");
    expect(withQuery("/p", {})).toBe("/p");
  });
  it("getQuery", () => {
    expect({ ...getQuery("http://h/p?a=1&a=2&b=%20#x") }).toEqual({ a: ["1", "2"], b: " " });
    expect({ ...getQuery("/p") }).toEqual({});
  });
  it("filterQuery", () => {
    expect(filterQuery("/p?a=1&b=2", (k) => k !== "a")).toBe("/p?b=2");
    expect(filterQuery("/p?a=1&b=2", () => false)).toBe("/p");
    expect(filterQuery("/p?a=1", () => true)).toBe("/p?a=1");
    expect(filterQuery("/p", () => false)).toBe("/p");
    expect(filterQuery("/p?a=1&a=2&b=3", (_k, v) => Array.isArray(v))).toBe("/p?a=1&a=2");
    expect(filterQuery("/p?a=1#h", (k) => k !== "a")).toBe("/p#h");
  });
});

describe("fragments / host", () => {
  it("withFragment", () => {
    expect(withFragment("/p", "top")).toBe("/p#top");
    expect(withFragment("/p#old", "new")).toBe("/p#new");
    expect(withFragment("/p#old", "")).toBe("/p#old");
    expect(withFragment("/p#old", "#")).toBe("/p#old");
    expect(withFragment("/p?a=1", "a b")).toBe("/p?a=1#a%20b");
  });
  it("withoutFragment", () => {
    expect(withoutFragment("http://h/p?a=1#x")).toBe("http://h/p?a=1");
    expect(withoutFragment("/p")).toBe("/p");
  });
  it("withoutHost", () => {
    expect(withoutHost("http://h:80/p?a#x")).toBe("/p?a#x");
    expect(withoutHost("http://h")).toBe("/");
    expect(withoutHost("/p")).toBe("/p");
  });
});

describe("join / resolve", () => {
  it("joinURL", () => {
    expect(joinURL("a", "b", "c")).toBe("a/b/c");
    expect(joinURL("/a/", "/b/")).toBe("/a/b/");
    expect(joinURL("", "b")).toBe("b");
    expect(joinURL("a", "", "/")).toBe("a");
    expect(joinURL("http://h", "x")).toBe("http://h/x");
  });
  it("joinRelativeURL", () => {
    expect(joinRelativeURL("/a/b", "../c")).toBe("/a/c");
    expect(joinRelativeURL("a", "../b")).toBe("b");
    expect(joinRelativeURL("./a", "b")).toBe("./a/b");
    expect(joinRelativeURL("/a", "./b/")).toBe("/a/b/");
    expect(joinRelativeURL("http://h", "..", "x")).toBe("http://h/x");
    expect(joinRelativeURL("", "/", "a")).toBe("/a");
  });
  it("resolveURL", () => {
    expect(resolveURL("http://h/a", "b")).toBe("http://h/a/b");
    expect(resolveURL("http://h/a?x=1", "b?y=2")).toBe("http://h/a/b?x=1&y=2");
    expect(resolveURL("http://h/a#1", "#2")).toBe("http://h/a#2");
    expect(resolveURL("http://h/a#1", "#")).toBe("http://h/a#1");
    expect(resolveURL("http://h/a?x=1", "?")).toBe("http://h/a?x=1");
    expect(resolveURL("http://h/a", "", "/")).toBe("http://h/a");
    expect(resolveURL()).toBe("");
    expect(resolveURL("/a", "?x=1")).toBe("/a?x=1");
    expect(() => resolveURL(1 as any)).toThrow(TypeError);
  });
});

describe("normalizeURL / equality", () => {
  it("normalizeURL", () => {
    expect(normalizeURL("http://exämple.com/a b?x=1&x=2#h i")).toBe(
      "http://xn--exmple-cua.com/a%20b?x=1&x=2#h%20i",
    );
    expect(normalizeURL("/a%2Fb")).toBe("/a%2Fb");
    expect(normalizeURL("/?b=2&a=1")).toBe("/?b=2&a=1");
  });
  it("isSamePath", () => {
    expect(isSamePath("/a/", "/a")).toBe(true);
    expect(isSamePath("/a%20b", "/a b/")).toBe(true);
    expect(isSamePath("/a", "/b")).toBe(false);
  });
  it("isEqual options", () => {
    expect(isEqual("/a", "a/")).toBe(true);
    expect(isEqual("/a", "/a/", { trailingSlash: true })).toBe(false);
    expect(isEqual("/a", "a", { leadingSlash: true })).toBe(false);
    expect(isEqual("/a%20b", "/a b")).toBe(true);
    expect(isEqual("/a%20b", "/a b", { encoding: true })).toBe(false);
  });
});

describe("$URL", () => {
  it("rejects non-strings", () => {
    expect(() => new $URL(1 as any)).toThrow(TypeError);
  });
  it("exposes components", () => {
    const u = createURL("https://us%40er:pw@Example.com:81/a%20b?x=1&x=2&y=%7B#frag");
    expect(u.protocol).toBe("https:");
    expect(u.username).toBe("us@er");
    expect(u.password).toBe("pw");
    expect(u.hostname).toBe("Example.com");
    expect(u.port).toBe("81");
    expect(u.pathname).toBe("/a b");
    expect(u.query).toMatchObject({ x: ["1", "2"], y: "{" });
    expect(u.hash).toBe("#frag");
    expect(u.hasProtocol).toBeTruthy();
    expect(u.isAbsolute).toBeTruthy();
    expect(u.origin).toBe("https://Example.com:81");
  });
  it("defaults for empty/relative input", () => {
    const u = new $URL();
    expect(u.href).toBe("");
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.isAbsolute).toBeFalsy();
    expect(new $URL("rel/x").isAbsolute).toBe(false);
    expect(new $URL("/x").isAbsolute).toBe(true);
  });
  it("builds href with encoded auth", () => {
    const u = createURL("http://a%40b:c%2Fd@h.com/p?q=1#x");
    expect(u.encodedAuth).toBe("a%40b:c%2Fd");
    expect(u.href).toBe("http://a%40b:c%2Fd@h.com/p?q=1#x");
    expect(`${u}`).toBe(u.href);
    expect(JSON.stringify({ u })).toBe(JSON.stringify({ u: u.href }));
  });
  it("search and searchParams", () => {
    const u = createURL("/p?a=1&a=2&b=x+y");
    expect(u.search).toBe("?a=1&a=2&b=x+y");
    expect(u.searchParams.getAll("a")).toEqual(["1", "2"]);
    expect(u.searchParams.get("b")).toBe("x y");
    u.query = { o: { k: 1 } as any };
    expect(u.searchParams.get("o")).toBe('{"k":1}');
    u.query = {};
    expect(u.search).toBe("");
  });
  it("append", () => {
    const u = createURL("http://h/a?x=1#old");
    u.append(createURL("/b?y=2#new"));
    expect(u.href).toBe("http://h/a/b?x=1&y=2#new");
    const v = createURL("/a");
    v.append(createURL(""));
    expect(v.href).toBe("/a");
    expect(() => u.append(createURL("http://x.com"))).toThrow("Cannot append");
  });
});
