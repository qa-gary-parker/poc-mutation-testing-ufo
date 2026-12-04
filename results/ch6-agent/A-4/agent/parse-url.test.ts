import { describe, expect, it } from "vitest";
import {
  $URL,
  createURL,
  decode,
  decodePath,
  decodeQueryKey,
  decodeQueryValue,
  encode,
  encodeHash,
  encodeHost,
  encodeParam,
  encodePath,
  encodeQueryItem,
  encodeQueryKey,
  encodeQueryValue,
  parseAuth,
  parseFilename,
  parseHost,
  parsePath,
  parseQuery,
  parseURL,
  stringifyParsedURL,
  stringifyQuery,
} from "../src";

describe("parseURL", () => {
  it("full url", () => {
    expect(parseURL("HTTP://u:p@Foo.com:80/a/b?x=1#h")).toMatchObject({
      protocol: "http:",
      auth: "u:p",
      host: "Foo.com:80",
      pathname: "/a/b",
      search: "?x=1",
      hash: "#h",
    });
  });

  it("relative / empty", () => {
    expect(parseURL()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parseURL("foo.com/a?b#c")).toEqual({
      pathname: "foo.com/a",
      search: "?b",
      hash: "#c",
    });
  });

  it("default protocol", () => {
    expect(parseURL("foo.com/a", "https://")).toMatchObject({
      protocol: "https:",
      host: "foo.com",
      pathname: "/a",
    });
    expect(parseURL("http://a.com/", "https://").protocol).toBe("http:");
  });

  it("protocol relative and backslashes", () => {
    const p = parseURL("//a.com/x");
    expect(p.protocol).toBe("");
    expect(p.host).toBe("a.com");
    expect(stringifyParsedURL(p)).toBe("//a.com/x");
    expect(parseURL("http:\\\\a.com\\x").pathname).toBe("/x");
  });

  it("script protocols", () => {
    expect(parseURL("JavaScript:alert(1)")).toEqual({
      protocol: "javascript:",
      pathname: "alert(1)",
      href: "JavaScript:alert(1)",
      auth: "",
      host: "",
      search: "",
      hash: "",
    });
    expect(parseURL(" \0data:text/html,x?y#z").pathname).toBe(
      "text/html,x?y#z",
    );
    expect(parseURL("blob:abc").protocol).toBe("blob:");
    expect(parseURL("vbscript:x").protocol).toBe("vbscript:");
  });

  it("file protocol drive letters", () => {
    expect(parseURL("file:///C:/a/b").pathname).toBe("C:/a/b");
    expect(parseURL("file:///a/b").pathname).toBe("/a/b");
  });

  it("host ends at ? or #", () => {
    expect(parseURL("http://a.com?x=1")).toMatchObject({
      host: "a.com",
      pathname: "",
      search: "?x=1",
    });
    expect(parseURL("http://a.com#h")).toMatchObject({
      host: "a.com",
      hash: "#h",
    });
  });

  it("@ in path is not auth", () => {
    const p = parseURL("http://a.com/x@y");
    expect(p.auth).toBe("");
    expect(p.host).toBe("a.com");
    expect(p.pathname).toBe("/x@y");
  });
});

describe("parsePath / parseAuth / parseHost", () => {
  it("parsePath", () => {
    expect(parsePath("/a?b=1#c")).toEqual({
      pathname: "/a",
      search: "?b=1",
      hash: "#c",
    });
    expect(parsePath("/a#c?d")).toEqual({
      pathname: "/a",
      search: "",
      hash: "#c?d",
    });
    expect(parsePath()).toEqual({ pathname: "", search: "", hash: "" });
    expect(parsePath("?a")).toEqual({ pathname: "", search: "?a", hash: "" });
  });

  it("parseAuth", () => {
    expect(parseAuth("u:p")).toEqual({ username: "u", password: "p" });
    expect(parseAuth("a%20b:c%40d")).toEqual({
      username: "a b",
      password: "c@d",
    });
    expect(parseAuth("u")).toEqual({ username: "u", password: "" });
    expect(parseAuth()).toEqual({ username: "", password: "" });
  });

  it("parseHost", () => {
    expect(parseHost("foo.com:8080")).toEqual({
      hostname: "foo.com",
      port: "8080",
    });
    expect(parseHost("foo.com")).toEqual({
      hostname: "foo.com",
      port: undefined,
    });
    expect(parseHost("f%6Fo.com").hostname).toBe("foo.com");
    expect(parseHost().hostname).toBe("");
  });
});

describe("stringifyParsedURL", () => {
  it("round trips", () => {
    for (const u of [
      "http://u:p@a.com:1/x?y=1#z",
      "//a.com/x",
      "/x?y#z",
      "x",
      "",
    ]) {
      expect(stringifyParsedURL(parseURL(u))).toBe(u);
    }
  });

  it("adds ? to search and handles partials", () => {
    expect(stringifyParsedURL({ pathname: "/a", search: "x=1" })).toBe(
      "/a?x=1",
    );
    expect(stringifyParsedURL({ pathname: "/a", search: "?x=1" })).toBe(
      "/a?x=1",
    );
    expect(stringifyParsedURL({})).toBe("");
    expect(stringifyParsedURL({ protocol: "http:", host: "a.com" })).toBe(
      "http://a.com",
    );
    expect(stringifyParsedURL({ host: "a.com", auth: "u" })).toBe("u@a.com");
  });
});

describe("parseFilename", () => {
  it("works", () => {
    expect(parseFilename("http://e.com/path/to/file.ext")).toBe("file.ext");
    expect(parseFilename("/a/b?x=/c.d")).toBe("b");
    expect(parseFilename("/path/to/.hidden", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/to/.hidden")).toBe(".hidden");
    expect(parseFilename("/path/to/dir", { strict: true })).toBeUndefined();
    expect(parseFilename("/path/to/dir")).toBe("dir");
    expect(parseFilename("/path/to/")).toBeUndefined();
    expect(parseFilename()).toBeUndefined();
    expect(parseFilename("/a.b/c", { strict: true })).toBeUndefined();
  });
});

describe("encoding", () => {
  it("encode", () => {
    expect(encode("a b")).toBe("a%20b");
    expect(encode(1)).toBe("1");
    expect(encode("a|b")).toBe("a|b");
    expect(encode("é")).toBe("%C3%A9");
    expect(encode("/a?b#c")).toBe("/a?b#c");
  });

  it("encodeHash", () => {
    expect(encodeHash("a{b}^c|d`")).toBe("a{b}^c|d%60");
    expect(encodeHash("a b")).toBe("a%20b");
  });

  it("encodePath", () => {
    expect(encodePath("/a b?c#d&e+f")).toBe("/a%20b%3Fc%23d%26e%2Bf");
    expect(encodePath("a%2Fb")).toBe("a%2Fb");
    expect(encodePath("a%252Fb")).toBe("a%25252Fb");
    expect(encodePath(5)).toBe("5");
  });

  it("encodeParam", () => {
    expect(encodeParam("a/b c")).toBe("a%2Fb%20c");
  });

  it("encodeQueryValue / Key", () => {
    expect(encodeQueryValue("a b+c&d#e/f")).toBe("a+b%2Bc%26d%23e%2Ff");
    expect(encodeQueryValue("a=b")).toBe("a=b");
    expect(encodeQueryKey("a=b")).toBe("a%3Db");
    expect(encodeQueryValue("`^")).toBe("`^");
    expect(encodeQueryValue(5)).toBe("5");
    expect(encodeQueryKey(5)).toBe("5");
  });

  it("encodeQueryItem", () => {
    expect(encodeQueryItem("a", "b c")).toBe("a=b+c");
    expect(encodeQueryItem("a", 5)).toBe("a=5");
    expect(encodeQueryItem("a", 0)).toBe("a=0");
    expect(encodeQueryItem("a", true)).toBe("a=true");
    expect(encodeQueryItem("a", false)).toBe("a=false");
    expect(encodeQueryItem("a", "")).toBe("a");
    expect(encodeQueryItem("a", null)).toBe("a");
    expect(encodeQueryItem("a", undefined)).toBe("a");
    expect(encodeQueryItem("a b", ["x", "y"])).toBe("a+b=x&a+b=y");
    expect(encodeQueryItem("a", [])).toBe("");
  });

  it("decode*", () => {
    expect(decode("a%20b")).toBe("a b");
    expect(decode("%E0%A4%A")).toBe("%E0%A4%A");
    expect(decode()).toBe("");
    expect(decode(12)).toBe("12");
    expect(decodePath("a%2Fb%2fc")).toBe("a%2Fb%2Fc");
    expect(decodePath("a%20b")).toBe("a b");
    expect(decodeQueryKey("a+b%2B")).toBe("a b+");
    expect(decodeQueryValue("a+b%2B")).toBe("a b+");
  });

  it("encodeHost", () => {
    expect(encodeHost("münchen.de")).toBe("xn--mnchen-3ya.de");
    expect(encodeHost("example.com")).toBe("example.com");
    expect(encodeHost()).toBe("");
  });
});

describe("query", () => {
  it("parseQuery", () => {
    expect(parseQuery("?a=1&b=2")).toEqual({ a: "1", b: "2" });
    expect(parseQuery("a=1&a=2&a=3")).toEqual({ a: ["1", "2", "3"] });
    expect(parseQuery("a")).toEqual({ a: "" });
    expect(parseQuery("a=")).toEqual({ a: "" });
    expect(parseQuery("a=b=c")).toEqual({ a: "b=c" });
    expect(parseQuery("&&a=1&")).toEqual({ a: "1" });
    expect(parseQuery("")).toEqual({});
    expect(parseQuery()).toEqual({});
    expect(parseQuery("?")).toEqual({});
    expect(parseQuery("a+b=c+d")).toEqual({ "a b": "c d" });
    expect(parseQuery("%E5%A5%BD=%E5%A5%BD")).toEqual({ 好: "好" });
  });

  it("parseQuery ignores prototype keys", () => {
    const q = parseQuery("__proto__=1&constructor=2&%5F%5Fproto%5F%5F=3&ok=4");
    expect(Object.keys(q)).toEqual(["ok"]);
    expect(Object.getPrototypeOf(q)).toBeNull();
    expect(({} as any).polluted).toBeUndefined();
  });

  it("stringifyQuery", () => {
    expect(stringifyQuery({ a: "1", b: "x y" })).toBe("a=1&b=x+y");
    expect(stringifyQuery({ a: undefined, b: 1 })).toBe("b=1");
    expect(stringifyQuery({ a: [], b: 1 })).toBe("b=1");
    expect(stringifyQuery({ a: ["1", "2"] })).toBe("a=1&a=2");
    expect(stringifyQuery({ a: null, b: "" })).toBe("a&b");
    expect(stringifyQuery({})).toBe("");
    expect(stringifyQuery({ "a&b": "c=d" })).toBe("a%26b=c=d");
  });

  it("round trips", () => {
    const q = { "k e&y": ["v 1", "v+2"], z: "a/b#c" };
    expect(parseQuery(stringifyQuery(q))).toEqual(q);
  });
});

describe("$URL", () => {
  it("parses components", () => {
    const u = createURL(
      "https://us%20er:p%40ss@Example.com:8080/a%20b/c?x=1&x=2&y=z#frag",
    );
    expect(u).toBeInstanceOf($URL);
    expect(u.protocol).toBe("https:");
    expect(u.auth).toBe("us er:p@ss");
    expect(u.username).toBe("us er");
    expect(u.password).toBe("p@ss");
    expect(u.host).toBe("Example.com:8080");
    expect(u.hostname).toBe("Example.com");
    expect(u.port).toBe("8080");
    expect(u.pathname).toBe("/a b/c");
    expect(u.query).toEqual({ x: ["1", "2"], y: "z" });
    expect(u.hash).toBe("#frag");
    expect(u.search).toBe("?x=1&x=2&y=z");
    expect(u.origin).toBe("https://Example.com:8080");
    expect(u.fullpath).toBe("/a%20b/c?x=1&x=2&y=z#frag");
    expect(u.encodedAuth).toBe("us%20er:p%40ss");
    expect(u.href).toBe(
      "https://us%20er:p%40ss@Example.com:8080/a%20b/c?x=1&x=2&y=z#frag",
    );
    expect(u.toString()).toBe(u.href);
    expect(JSON.stringify({ u })).toBe(JSON.stringify({ u: u.href }));
    expect(u.isAbsolute).toBeTruthy();
    expect(u.hasProtocol).toBe(6);
  });

  it("defaults for relative input", () => {
    const u = new $URL("a/b");
    expect(u.protocol).toBe("");
    expect(u.hasProtocol).toBe(0);
    expect(u.isAbsolute).toBeFalsy();
    expect(u.port).toBe("");
    expect(u.password).toBe("");
    expect(u.username).toBe("");
    expect(u.encodedAuth).toBe("");
    expect(u.search).toBe("");
    expect(u.origin).toBe("");
    expect(u.href).toBe("a/b");
    expect(new $URL().href).toBe("");
    expect(new $URL("/a").isAbsolute).toBe(true);
  });

  it("encodedAuth without password", () => {
    expect(new $URL("http://us er@a.com").encodedAuth).toBe("us%20er");
  });

  it("origin encodes host; href omits protocol for non-absolute", () => {
    expect(new $URL("http://münchen.de/x").origin).toBe(
      "http://xn--mnchen-3ya.de",
    );
    expect(new $URL("//a.com/x").href).toBe("/x");
  });

  it("throws on non-string", () => {
    expect(() => new $URL(1 as any)).toThrow(TypeError);
    expect(() => new $URL(null as any)).toThrow(
      "URL input should be string received object (null)",
    );
  });

  it("searchParams", () => {
    const u = new $URL("/a?x=1&x=2&y=z");
    const p = u.searchParams;
    expect(p.getAll("x")).toEqual(["1", "2"]);
    expect(p.get("y")).toBe("z");
    u.query.n = 5 as any;
    expect(u.searchParams.get("n")).toBe("5");
  });

  it("append", () => {
    const a = new $URL("http://h.com/a?x=1#one");
    a.append(new $URL("b?y=2#two"));
    expect(a.href).toBe("http://h.com/a/b?x=1&y=2#two");

    const b = new $URL("http://h.com/a/?x=1#one");
    b.append(new $URL("?x=2"));
    expect(b.href).toBe("http://h.com/a/?x=2#one");

    expect(() => a.append(new $URL("http://x.com"))).toThrow(
      "Cannot append a URL with protocol",
    );
  });
});
