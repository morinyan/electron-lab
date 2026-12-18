;; Reproducible WebAssembly source, compiled by WABT rather than a JavaScript fallback.
(module
  ;; 100000 doubles need 800000 bytes. Memory grows explicitly within a fixed bound.
  (memory (export "memory") 1 16)
  (func (export "sum") (param $pointer i32) (param $count i32) (result f64)
    (local $index i32)
    (local $result f64)
    (local $compensation f64)
    (local $adjusted f64)
    (local $next f64)
    (block $done
      (loop $values
        (br_if $done (i32.ge_u (local.get $index) (local.get $count)))
        (local.set $adjusted
          (f64.sub
            (f64.load (i32.add (local.get $pointer) (i32.mul (local.get $index) (i32.const 8))))
            (local.get $compensation)))
        (local.set $next (f64.add (local.get $result) (local.get $adjusted)))
        (local.set $compensation
          (f64.sub (f64.sub (local.get $next) (local.get $result)) (local.get $adjusted)))
        (local.set $result (local.get $next))
        (local.set $index (i32.add (local.get $index) (i32.const 1)))
        (br $values)))
    (local.get $result))
  (func (export "mean") (param $pointer i32) (param $count i32) (result f64)
    (if (result f64) (i32.eqz (local.get $count))
      (then (f64.const nan))
      (else (f64.div (call 0 (local.get $pointer) (local.get $count)) (f64.convert_i32_u (local.get $count))))))
)
