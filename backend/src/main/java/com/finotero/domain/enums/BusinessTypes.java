package com.finotero.domain.enums;

import java.util.Set;

/** Kinds of business a customer can be. Keep in step with frontend/src/lib/businessTypes.ts. */
public final class BusinessTypes {

    public static final Set<String> ALL = Set.of(
            "epc_civil", "epc_power", "epc_solar", "epc_specialist", "contractor_firm", "homebuild_startup", "realty",
            "mfg_metal", "mfg_electronics", "mfg_small", "mfg_textile", "mfg_solar", "mfg_consumer", "mfg_contract",
            "mfg_food", "d2c_brand", "auto_dealer", "jeweller", "retail", "trader", "trader_new", "health_trade",
            "it_services", "manpower", "logistics_light", "logistics_fleet",
            "nbfc", "fin_guarantee", "broker", "holding");

    private BusinessTypes() {
    }
}
