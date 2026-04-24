console.log("✅ 开始加载应用...");

require([
    "esri/Map",
    "esri/views/MapView",
    "esri/layers/WebTileLayer",
    "esri/layers/FeatureLayer",
    "esri/Basemap",
    "esri/widgets/ScaleBar",
    "esri/widgets/Legend",
    "esri/widgets/Search",
    "esri/widgets/LayerList",
    "esri/widgets/BasemapGallery",
    "esri/widgets/Compass",
    "esri/Graphic",
    "esri/core/reactiveUtils"
], function(
    Map, MapView, WebTileLayer, FeatureLayer, Basemap,
    ScaleBar, Legend, Search, LayerList, BasemapGallery,
    Compass, Graphic, reactiveUtils
) {
    
    console.log("✅ ArcGIS 4.x 模块加载完成");

    // ========== 1. 创建底图（确保每个都有唯一ID和正确配置） ==========
    
    // OSM 街道图
    const osmLayer = new WebTileLayer({
        urlTemplate: "https://{subDomain}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        subDomains: ["a", "b", "c"],
        title: "OpenStreetMap"
    });
    
    const basemapOSM = new Basemap({
        baseLayers: [osmLayer],
        title: "街道图",
        id: "osm",
        thumbnailUrl: "https://www.arcgis.com/sharing/rest/content/items/3b93337983e9436b8b2dcddb1882a4a6/info/thumbnail/street_thumb_b2wm.jpg"
    });
    
    // CartoDB 浅色底图
    const cartoLayer = new WebTileLayer({
        urlTemplate: "https://{subDomain}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png",
        subDomains: ["a", "b", "c", "d"],
        title: "CartoDB"
    });
    
    const basemapCarto = new Basemap({
        baseLayers: [cartoLayer],
        title: "浅色底图",
        id: "carto",
        thumbnailUrl: "https://www.arcgis.com/sharing/rest/content/items/75a3ce8990674a4ebd7023a453a88e84/info/thumbnail/carto_thumb.jpg"
    });
    
    // OSM 地形图（使用不同的OSM样式）
    const terrainLayer = new WebTileLayer({
        urlTemplate: "https://{subDomain}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png",
        subDomains: ["a", "b", "c"],
        title: "CyclOSM"
    });
    
    const basemapTerrain = new Basemap({
        baseLayers: [terrainLayer],
        title: "地形图",
        id: "terrain",
        thumbnailUrl: "https://www.arcgis.com/sharing/rest/content/items/58a1f264ab5742c0933350c1f15a53de/info/thumbnail/terrain_thumb.jpg"
    });

    // ========== 2. 创建地图（使用第一个底图） ==========
    
    const map = new Map({
        basemap: basemapOSM
    });
    
    // ========== 3. 创建视图 ==========
    
    const view = new MapView({
        container: "mapView",
        map: map,
        center: [116.4074, 39.9042],
        zoom: 10,
        constraints: {
            minZoom: 3,
            maxZoom: 18
        },
        popup: {
            dockEnabled: false,
            dockOptions: {
                buttonEnabled: false,
                breakpoint: false
            }
        }
    });
    
    // ========== 4. 添加 GeoScene Online 专题图层 ==========
    
    const geosceneUrl = "https://www.geosceneonline.cn/server/rest/services/Hosted/北京2h可达圈/FeatureServer";
    let geosceneLayer = null;
    let geosceneLoaded = false;
    
    try {
        geosceneLayer = new FeatureLayer({
            url: geosceneUrl,
            title: "GeoScene Online 专题图层",
            outFields: ["*"],
            popupTemplate: {
                title: "事件信息",
                content: function(feature) {
                    const attrs = feature.graphic.attributes;
                    let content = "<div style='padding:10px'>";
                    for (let key in attrs) {
                        if (attrs[key] !== null && attrs[key] !== undefined) {
                            content += `<p><b>${key}:</b> ${attrs[key]}</p>`;
                        }
                    }
                    content += "</div>";
                    return content;
                }
            },
            visible: true
        });
        
        map.add(geosceneLayer);
        console.log("✅ GeoScene Online 图层已添加");
        
        // 异步加载，不阻塞
        geosceneLayer.load().then(function() {
            console.log("✅ GeoScene 图层加载成功");
            geosceneLoaded = true;
            if (geosceneLayer.fullExtent) {
                view.goTo(geosceneLayer.fullExtent).catch(() => {});
            }
            updateLegend();
        }).catch(function(error) {
            console.warn("⚠️ GeoScene 加载失败:", error.message);
            showNotification("GeoScene 图层加载失败（可能需要登录），已显示备用数据", "warning");
            map.remove(geosceneLayer);
            geosceneLayer = null;
        });
        
    } catch (e) {
        console.error("❌ GeoScene 创建失败:", e);
    }

    // ========== 5. 添加城市数据（内存数据源） ==========
    
    const cityPoints = [
        {name: "北京", lon: 116.4074, lat: 39.9042, pop: 21540000, type: "首都"},
        {name: "上海", lon: 121.4737, lat: 31.2304, pop: 24280000, type: "直辖市"},
        {name: "广州", lon: 113.2644, lat: 23.1291, pop: 15300000, type: "省会"},
        {name: "深圳", lon: 114.0579, lat: 22.5431, pop: 13440000, type: "特区"},
        {name: "成都", lon: 104.0668, lat: 30.5728, pop: 16580000, type: "省会"},
        {name: "杭州", lon: 120.1551, lat: 30.2741, pop: 10360000, type: "省会"},
        {name: "武汉", lon: 114.3054, lat: 30.5928, pop: 11220000, type: "省会"},
        {name: "西安", lon: 108.9398, lat: 34.3416, pop: 10000000, type: "省会"},
        {name: "重庆", lon: 106.5516, lat: 29.5630, pop: 31240000, type: "直辖市"},
        {name: "南京", lon: 118.7969, lat: 32.0603, pop: 8500000, type: "省会"}
    ];
    
    const citiesLayer = new FeatureLayer({
        source: cityPoints.map((city, index) => ({
            geometry: {
                type: "point",
                longitude: city.lon,
                latitude: city.lat
            },
            attributes: {
                ObjectID: index,
                CITY_NAME: city.name,
                POP: city.pop,
                TYPE: city.type,
                CNTRY_NAME: "中国"
            }
        })),
        objectIdField: "ObjectID",
        fields: [
            {name: "ObjectID", type: "oid"},
            {name: "CITY_NAME", type: "string"},
            {name: "POP", type: "integer"},
            {name: "TYPE", type: "string"},
            {name: "CNTRY_NAME", type: "string"}
        ],
        title: "中国主要城市",
        renderer: {
            type: "class-breaks",
            field: "POP",
            classBreakInfos: [
                {
                    minValue: 0,
                    maxValue: 10000000,
                    symbol: {
                        type: "simple-marker",
                        color: "#667eea",
                        size: 10,
                        outline: { color: "white", width: 2 }
                    },
                    label: "小型城市 (<1000万)"
                },
                {
                    minValue: 10000001,
                    maxValue: 20000000,
                    symbol: {
                        type: "simple-marker",
                        color: "#764ba2",
                        size: 14,
                        outline: { color: "white", width: 2 }
                    },
                    label: "中型城市 (1000-2000万)"
                },
                {
                    minValue: 20000001,
                    maxValue: 50000000,
                    symbol: {
                        type: "simple-marker",
                        color: "#f093fb",
                        size: 18,
                        outline: { color: "white", width: 3 }
                    },
                    label: "大型城市 (>2000万)"
                }
            ]
        },
        popupTemplate: {
            title: "<b>{CITY_NAME}</b> <span style='color:#666;font-size:12px'>({TYPE})</span>",
            content: `
                <div style='padding:10px'>
                    <p><b>人口：</b>{POP} 人</p>
                    <p><b>类型：</b>{TYPE}</p>
                    <p><b>国家：</b>{CNTRY_NAME}</p>
                </div>
            `
        }
    });
    
    map.add(citiesLayer);

    // ========== 6. 添加中心点标记 ==========
    
    const centerGraphic = new Graphic({
        geometry: {
            type: "point",
            longitude: 116.4074,
            latitude: 39.9042
        },
        symbol: {
            type: "simple-marker",
            style: "cross",
            color: "red",
            size: 12,
            outline: { color: "white", width: 2 }
        },
        attributes: { name: "北京市中心" },
        popupTemplate: {
            title: "北京市中心",
            content: "天安门广场附近"
        }
    });
    
    view.graphics.add(centerGraphic);

    // ========== 7. 添加微件 ==========
    
    // 比例尺
    const scaleBar = new ScaleBar({
        view: view,
        unit: "metric",
        style: "line"
    });
    view.ui.add(scaleBar, "bottom-left");
    
    // 图例
    let legend = null;
    function updateLegend() {
        if (legend) {
            view.ui.remove(legend);
        }
        
        const layerInfos = [];
        
        if (geosceneLayer && geosceneLoaded) {
            layerInfos.push({
                layer: geosceneLayer,
                title: "GeoScene Online 数据"
            });
        }
        
        layerInfos.push({
            layer: citiesLayer,
            title: "城市规模（按人口）"
        });
        
        legend = new Legend({
            view: view,
            layerInfos: layerInfos,
            style: "classic"
        });
        view.ui.add(legend, "bottom-left");
    }
    
    updateLegend();
    
    // 指南针
    const compass = new Compass({
        view: view
    });
    view.ui.add(compass, "top-left");
    
    // ========== 8. 修复搜索功能 ==========
    
    // ✅ 方法1：使用默认搜索源（推荐，最简单）
    const search = new Search({
        view: view,
        container: "searchWidget",
        // includeDefaultSources: true,  // 启用默认源（可以搜索全球地址）
        // 或者使用自定义源
        sources: [{
            layer: citiesLayer,
            searchFields: ["CITY_NAME"],
            displayField: "CITY_NAME",
            exactMatch: false,
            outFields: ["CITY_NAME", "POP", "TYPE"],
            name: "城市搜索",
            placeholder: "搜索城市（如：北京）",
            maxResults: 5,
            maxSuggestions: 5,
            suggestionTemplate: "{CITY_NAME} - {TYPE}"
        }],
        popupEnabled: true,
        resultGraphicEnabled: true,
        autoSelect: true
    });
    
    // 搜索事件监听
    search.on("search-complete", function(event) {
        console.log("搜索完成:", event);
    });
    
    search.on("search-clear", function() {
        console.log("搜索清除");
    });
    
    // ========== 9. 修复底图库功能 ==========
    
    // ✅ 方法：使用 view 的 ui 添加，而不是 container
    // 或者确保 container 方式正确配置
    
    const basemapGallery = new BasemapGallery({
        view: view,
        container: "basemapGallery",  // 使用容器方式
        source: [basemapOSM, basemapCarto, basemapTerrain]
        // 移除 activeBasemap，让组件自己管理
    });
    
    // 监听底图切换事件
    basemapGallery.watch("activeBasemap", function(newBasemap) {
        if (newBasemap) {
            console.log("🗺️ 切换到底图:", newBasemap.title);
            
            // 显示切换提示
            view.popup.open({
                title: "底图已切换",
                content: `当前使用：<b>${newBasemap.title}</b>`,
                location: view.center,
                actions: []
            });
            
            setTimeout(() => {
                view.popup.close();
            }, 2000);
        }
    });
    
    // ========== 10. 图层列表 ==========
    
    const layerList = new LayerList({
        view: view,
        container: "layerListWidget",
        listItemCreatedFunction: function(event) {
            const item = event.item;
            
            if (item.title && item.title.includes("GeoScene")) {
                item.panel = {
                    content: "来自 GeoScene Online 的专题数据",
                    className: "esri-icon-description"
                };
            }
            
            if (item.title && item.title.includes("中国主要城市")) {
                item.panel = {
                    content: "展示中国10个主要城市<br>按人口规模分级显示",
                    className: "esri-icon-description"
                };
                item.actionsSections = [[{
                    title: "缩放至图层",
                    className: "esri-icon-zoom-in-magnifying-glass",
                    id: "zoom-to-layer"
                }]];
            }
        }
    });
    
    layerList.on("trigger-action", function(event) {
        if (event.action.id === "zoom-to-layer") {
            view.goTo(citiesLayer.fullExtent);
        }
    });

    // ========== 11. 加载完成处理 ==========
    
    view.when(function() {
        console.log("🎉 地图加载成功！");
        
        // 检查搜索和底图库是否正确初始化
        console.log("搜索框状态:", search ? "已初始化" : "未初始化");
        console.log("底图库状态:", basemapGallery ? "已初始化" : "未初始化");
        
        view.popup.open({
            title: "🎉 欢迎使用 WebGIS 应用",
            content: `
                <div style='text-align:center;padding:10px'>
                    <p style='font-size:16px;margin-bottom:10px'><b>地图加载完成！</b></p>
                    <p>✅ 底图：<b>OpenStreetMap</b></p>
                    ${geosceneLoaded ? 
                        "<p>✅ GeoScene Online 专题图层已加载</p>" : 
                        "<p>⚠️ GeoScene 图层未加载（备用数据可用）</p>"
                    }
                    <p>🔍 <b>搜索框</b>：输入城市名（如"北京"）</p>
                    <p>🗺️ <b>底图库</b>：点击右侧缩略图切换</p>
                    <p>🎯 <b>点击</b>地图标记查看详情</p>
                    <hr style='margin:10px 0'>
                    <p style='color:#666;font-size:12px'>功能测试：尝试搜索"北京"或切换底图</p>
                </div>
            `,
            location: view.center,
            actions: []
        });
        
        setTimeout(() => {
            view.popup.close();
        }, 8000);
        
    }).catch(function(error) {
        console.error("❌ 错误:", error);
    });

    // ========== 12. 交互增强 ==========
    
    view.on("click", function(event) {
        view.hitTest(event).then(function(response) {
            const results = response.results;
            if (results.length > 0) {
                const graphic = results[0].graphic;
                if (graphic && graphic.attributes) {
                    const attrs = graphic.attributes;
                    
                    if (attrs.CITY_NAME) {
                        view.popup.open({
                            location: event.mapPoint,
                            title: attrs.CITY_NAME,
                            content: `
                                <div style='padding:10px'>
                                    <p><b>人口：</b>${attrs.POP.toLocaleString()} 人</p>
                                    <p><b>类型：</b>${attrs.TYPE}</p>
                                    <p><b>坐标：</b>${event.mapPoint.longitude.toFixed(4)}, ${event.mapPoint.latitude.toFixed(4)}</p>
                                </div>
                            `
                        });
                    } else {
                        let content = "<div style='padding:10px'>";
                        for (let key in attrs) {
                            if (attrs[key] !== null) {
                                content += `<p><b>${key}:</b> ${attrs[key]}</p>`;
                            }
                        }
                        content += "</div>";
                        
                        view.popup.open({
                            location: event.mapPoint,
                            title: "GeoScene 数据",
                            content: content
                        });
                    }
                }
            }
        });
    });

    view.on("pointer-move", function(event) {
        view.hitTest(event).then(function(response) {
            const results = response.results;
            if (results.length > 0 && results[0].graphic.attributes) {
                view.container.style.cursor = "pointer";
            } else {
                view.container.style.cursor = "default";
            }
        });
    });

    // ========== 13. 通知功能 ==========
    
    function showNotification(message, type = "info") {
        const colors = {
            info: "#667eea",
            warning: "#f0ad4e",
            error: "#d9534f",
            success: "#5cb85c"
        };
        
        const div = document.createElement("div");
        div.style.cssText = `
            position: fixed;
            top: 70px;
            left: 50%;
            transform: translateX(-50%);
            background: ${colors[type] || colors.info};
            color: white;
            padding: 12px 24px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 9999;
            font-size: 14px;
            max-width: 400px;
            text-align: center;
        `;
        div.textContent = message;
        document.body.appendChild(div);
        
        setTimeout(() => {
            div.style.opacity = "0";
            div.style.transition = "opacity 0.5s";
            setTimeout(() => div.remove(), 500);
        }, 5000);
    }

    console.log("✅ 所有功能初始化完成");
});


