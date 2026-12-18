// Stable C Node-API: no direct V8 or Electron ABI dependencies.
#define NAPI_VERSION 8
#include <node_api.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>

namespace {
constexpr uint32_t kMaximumValues = 100000;
constexpr double kMaximumMagnitude = 1000000000.0;

bool Check(napi_env env, napi_status status) {
  if (status == napi_ok) return true;
  bool pending = false;
  napi_is_exception_pending(env, &pending);
  if (!pending) napi_throw_error(env, "NODE_API_ERROR", "A Node-API operation failed.");
  return false;
}

bool NumberProperty(napi_env env, napi_value object, const char* key, double value) {
  napi_value result;
  return Check(env, napi_create_double(env, value, &result)) &&
         Check(env, napi_set_named_property(env, object, key, result));
}

napi_value Summarize(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  if (!Check(env, napi_get_cb_info(env, info, &argc, args, nullptr, nullptr))) return nullptr;
  bool is_array = false;
  if (argc != 1 || !Check(env, napi_is_array(env, args[0], &is_array)) || !is_array) {
    napi_throw_type_error(env, "INVALID_VALUES", "summarize expects a numeric array.");
    return nullptr;
  }
  uint32_t count = 0;
  if (!Check(env, napi_get_array_length(env, args[0], &count))) return nullptr;
  if (count == 0 || count > kMaximumValues) {
    napi_throw_range_error(env, "INVALID_COUNT", "Array length must be between 1 and 100000.");
    return nullptr;
  }

  double sum = 0.0, compensation = 0.0, mean = 0.0, m2 = 0.0;
  double minimum = std::numeric_limits<double>::infinity();
  double maximum = -std::numeric_limits<double>::infinity();
  for (uint32_t index = 0; index < count; ++index) {
    napi_value item;
    napi_valuetype type;
    double value;
    if (!Check(env, napi_get_element(env, args[0], index, &item)) ||
        !Check(env, napi_typeof(env, item, &type))) return nullptr;
    if (type != napi_number || !Check(env, napi_get_value_double(env, item, &value)) ||
        !std::isfinite(value) || std::abs(value) > kMaximumMagnitude) {
      napi_throw_type_error(env, "INVALID_NUMBER", "Values must be finite numbers with magnitude at most 1e9.");
      return nullptr;
    }
    // Kahan summation limits cancellation; Welford calculates population variance.
    const double adjusted = value - compensation;
    const double next = sum + adjusted;
    compensation = (next - sum) - adjusted;
    sum = next;
    const double delta = value - mean;
    mean += delta / static_cast<double>(index + 1);
    m2 += delta * (value - mean);
    minimum = std::min(minimum, value);
    maximum = std::max(maximum, value);
  }

  napi_value result;
  if (!Check(env, napi_create_object(env, &result)) ||
      !NumberProperty(env, result, "count", count) ||
      !NumberProperty(env, result, "sum", sum) ||
      !NumberProperty(env, result, "mean", sum / count) ||
      !NumberProperty(env, result, "min", minimum) ||
      !NumberProperty(env, result, "max", maximum) ||
      !NumberProperty(env, result, "variance", std::max(0.0, m2 / count)) ||
      !NumberProperty(env, result, "nodeApiVersion", NAPI_VERSION)) return nullptr;
  return result;
}

napi_value Initialize(napi_env env, napi_value exports) {
  const napi_property_descriptor properties[] = {
    {"summarize", nullptr, Summarize, nullptr, nullptr, nullptr, napi_default, nullptr}
  };
  if (!Check(env, napi_define_properties(env, exports, 1, properties))) return nullptr;
  return exports;
}
}  // namespace
NAPI_MODULE(NODE_GYP_MODULE_NAME, Initialize)
