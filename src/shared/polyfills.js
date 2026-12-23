"use strict";

var globalThis = window;

(typeof Object.fromEntries != "function" &&
  Object.defineProperty(Object, "fromEntries", {
    configurable: !0,
    writable: !0,
    value: function (entries) {
      var result = {};
      return (
        Array.from(entries).forEach(function (pair) {
          Object.defineProperty(result, pair[0], { value: pair[1], enumerable: !0, writable: !0, configurable: !0 });
        }),
        result
      );
    },
  }),
  typeof Array.prototype.flatMap != "function" &&
    Object.defineProperty(Array.prototype, "flatMap", {
      configurable: !0,
      writable: !0,
      value: function (fn, that) {
        var out = [];
        return (
          this.forEach(function (value, i, list) {
            var v = fn.call(that, value, i, list);
            Array.isArray(v)
              ? v.forEach(function (x) {
                  out.push(x);
                })
              : out.push(v);
          }),
          out
        );
      },
    }));

appDialogCompat();
