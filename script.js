
let points = 120;

const wasteData = {
    plastic: {
        title: "Plastic Waste",
        ideas: [
            "Turn plastic bottles into self-watering planters.",
            "Make a bird feeder from a clean plastic bottle.",
            "Create desk organizers from plastic containers."
        ]
    },
    cardboard: {
        title: "Cardboard Waste",
        ideas: [
            "Make a desk organizer from cardboard boxes.",
            "Create decorative photo frames.",
            "Build storage boxes for stationery."
        ]
    },
    cloth: {
        title: "Old Clothes",
        ideas: [
            "Turn old T-shirts into reusable shopping bags.",
            "Make cushion covers from unused fabric.",
            "Create cleaning cloths from worn-out clothes."
        ]
    },
    glass: {
        title: "Glass Waste",
        ideas: [
            "Turn glass jars into decorative lights.",
            "Use jars as storage containers.",
            "Make small flower vases from glass bottles."
        ]
    },
    paper: {
        title: "Paper Waste",
        ideas: [
            "Make handmade recycled paper.",
            "Create paper-mache decorations.",
            "Use old newspapers for gift wrapping."
        ]
    },
    metal: {
        title: "Metal Waste",
        ideas: [
            "Turn clean metal cans into pencil holders.",
            "Use suitable cans as small plant pots.",
            "Create decorative pieces from safe metal scraps."
        ]
    },
    e_waste: {
        title: "Electronic Waste",
        ideas: [
            "Take old electronics to an authorized e-waste collection centre.",
            "Reuse suitable components only if handled safely.",
            "Donate working devices for reuse."
        ]
    },
    organic: {
        title: "Organic Waste",
        ideas: [
            "Make compost from suitable fruit and vegetable scraps.",
            "Use dry leaves as garden mulch.",
            "Start a small home composting system."
        ]
    },
    other: {
        title: "Other Waste",
        ideas: [
            "Check whether the item can be repaired or reused.",
            "Separate it according to local waste collection rules.",
            "Look for a suitable recycling or collection centre."
        ]
    }
};

// --------------------------------------------------
// ELEMENTS
// --------------------------------------------------

const fileInput = document.getElementById("file");
const preview = document.getElementById("preview");
const previewWrap = document.getElementById("previewWrap");
const dropZone = document.getElementById("dropZone");
const scanText = document.getElementById("scantext");

const resultBox = document.getElementById("resultBox");
const resultTitle = document.getElementById("resultTitle");
const resultDesc = document.getElementById("resultDesc");
const ideasContainer = document.getElementById("ideas");

const pointsElement = document.getElementById("pts");
const madeItButton = document.getElementById("madeIt");
const shareButton = document.getElementById("shareIdea");
const actionMessage = document.getElementById("actionMessage");
const removeImageButton = document.getElementById("removeImage");

let currentIdea = "";
let currentImageURL = null;
let isScanning = false;

// --------------------------------------------------
// SHOW REUSE IDEAS
// --------------------------------------------------

function showResult(type) {
    const item = wasteData[type];

    if (!item) {
        return;
    }

    currentIdea = item.title;

    resultTitle.textContent = item.title;
    resultDesc.textContent =
        "Here are some creative ways to give this material a second life.";

    ideasContainer.innerHTML = "";

    
item.ideas.forEach(function(idea) {

    const ideaCard = document.createElement("div");

    ideaCard.className = "idea-card";
    ideaCard.textContent = idea;

    // Make the idea card clickable
    ideaCard.style.cursor = "pointer";

    // Open the DIY tutorial when clicked
    ideaCard.addEventListener("click", function() {
        openTutorial(idea, type);
    });

    // Support keyboard users
    ideaCard.setAttribute("tabindex", "0");

    ideaCard.addEventListener("keydown", function(event) {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openTutorial(idea, type);
        }
    });

    ideasContainer.appendChild(ideaCard);

});


    resultBox.hidden = false;
    resultBox.style.display = "block";

    resultBox.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

    if (actionMessage) {
        actionMessage.textContent = "";
    }
}

// --------------------------------------------------
// DISPLAY UPLOADED IMAGE
// --------------------------------------------------


function displayPreview(file) {

    if (currentImageURL) {
        URL.revokeObjectURL(currentImageURL);
    }

    currentImageURL = URL.createObjectURL(file);

    preview.src = currentImageURL;

    // Make the preview visible
    previewWrap.hidden = false;
    previewWrap.style.display = "block";

    // Display uploaded filename
    const fileNameElement = document.getElementById("fileName");

    if (fileNameElement) {
        fileNameElement.textContent = file.name;
    }
}


// --------------------------------------------------
// AI IMAGE RECOGNITION
// --------------------------------------------------

async function recognizeImage(file) {

    if (isScanning) {
        return;
    }

    if (!file) {
        return;
    }

    if (!file.type.startsWith("image/")) {
        scanText.textContent = "Please select an image file.";
        return;
    }

    if (file.size > 10 * 1024 * 1024) {
        scanText.textContent = "Image must be smaller than 10 MB.";
        return;
    }

    isScanning = true;

    displayPreview(file);

    resultBox.hidden = true;
    resultBox.style.display = "none";

    scanText.textContent = "AI is examining your waste image...";

    if (dropZone) {
        dropZone.classList.add("scanning");
    }

    try {
        const formData = new FormData();
        formData.append("image", file);

        const response = await fetch("/api/recognize", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Recognition failed.");
        }

        const confidence = Math.round(data.confidence * 100);

        if (data.needs_review || data.confidence < 0.65) {
            scanText.textContent =
                "AI is not fully sure. Please check the suggested category.";

            resultTitle.textContent =
                "Possible match: " + (wasteData[data.category]?.title || "Other Waste");

            resultDesc.textContent =
                data.description +
                " Identified object: " + data.object +
                ". Confidence: " + confidence +
                "%. Please verify the material before using these ideas.";

            showResult(data.category);
            
            // Restore the uncertainty message after showResult.
            resultDesc.textContent =
                data.description +
                " Identified object: " + data.object +
                ". Confidence: " + confidence +
                "%. Please verify the material before using these ideas.";

        } else {
            scanText.textContent =
                "AI recognition complete!";

            showResult(data.category);

            resultDesc.textContent =
                data.description +
                " Identified object: " + data.object +
                ". AI confidence: " + confidence + "%.";
        }

    } catch (error) {
        console.error("Recognition error:", error);

        scanText.textContent =
            error.message || "Could not recognize this image. Please try again.";

    } finally {
        isScanning = false;

        if (dropZone) {
            dropZone.classList.remove("scanning");
        }
    }
}

// --------------------------------------------------
// FILE INPUT
// --------------------------------------------------

if (fileInput) {
    fileInput.addEventListener("change", function(event) {
        const file = event.target.files[0];

        if (file) {
            recognizeImage(file);
        }
    });
}

// --------------------------------------------------
// DRAG AND DROP
// --------------------------------------------------

if (dropZone) {

    dropZone.addEventListener("dragover", function(event) {
        event.preventDefault();
        dropZone.classList.add("drag-over");
    });

    dropZone.addEventListener("dragleave", function() {
        dropZone.classList.remove("drag-over");
    });

    dropZone.addEventListener("drop", function(event) {
        event.preventDefault();

        dropZone.classList.remove("drag-over");

        const file = event.dataTransfer.files[0];

        if (file) {
            recognizeImage(file);
        }
    });
}

// --------------------------------------------------
// CATEGORY BUTTONS
// --------------------------------------------------

document.querySelectorAll(".category-card").forEach(function(card) {
    card.addEventListener("click", function() {
        const type = card.dataset.type;
        showResult(type);
    });
});

// --------------------------------------------------
// ECO POINTS
// --------------------------------------------------

function addPoints() {
    points += 50;

    if (pointsElement) {
        pointsElement.textContent = points;
    }

    if (actionMessage) {
        actionMessage.textContent =
            "Great job! You earned 50 Eco Points!";
    }
}

// --------------------------------------------------
// SHARE IDEA
// --------------------------------------------------

async function shareIdea() {

    const text = "I found a creative reuse idea with WasteWala: " +
        currentIdea +
        ". Kachra Nahi, Ye To Khazana Hai!";

    try {
        if (navigator.share) {
            await navigator.share({
                title: "WasteWala Reuse Idea",
                text: text
            });
        } else {
            await navigator.clipboard.writeText(text);

            if (actionMessage) {
                actionMessage.textContent =
                    "Idea copied! You can share it with your friends.";
            }
        }
    } catch (error) {
        console.log("Sharing cancelled or unavailable:", error);
    }
}

// --------------------------------------------------
// BUTTON EVENTS
// --------------------------------------------------

if (madeItButton) {
    madeItButton.addEventListener("click", addPoints);
}

if (shareButton) {
    shareButton.addEventListener("click", shareIdea);
}

// --------------------------------------------------
// REMOVE IMAGE
// --------------------------------------------------


if (removeImageButton) {

    removeImageButton.addEventListener("click", function() {

        if (isScanning) return;

        if (currentImageURL) {
            URL.revokeObjectURL(currentImageURL);
            currentImageURL = null;
        }

        preview.src = "";

        previewWrap.hidden = true;
        previewWrap.style.display = "none";

        fileInput.value = "";

        scanText.textContent =
            "Upload a photo to let Gemini AI identify your waste.";

        resultBox.hidden = true;

    });
}

// --------------------------------------------------
// INITIAL POINTS
// --------------------------------------------------

if (pointsElement) {
    pointsElement.textContent = points;
}

// =====================================
// DIY TUTORIAL DATA
// =====================================

const ideaGuides = {

    "Turn plastic bottles into self-watering planters.": {
        description: "Make a simple planter that draws water through a cotton wick.",
        materials: [
            "A clean plastic bottle",
            "Cotton string or thick cotton wick",
            "Potting soil",
            "A small plant or seeds",
            "Water"
        ],
        steps: [
            "Wash the bottle thoroughly and remove its label.",
            "Ask an adult to help cut the bottle into two sections.",
            "Make a small hole in the bottle cap and pass the cotton wick through it.",
            "Fill the top section with soil and place your plant or seeds inside.",
            "Fill the bottom section with water.",
            "Place the top section upside down into the bottom section, making sure the wick reaches the water.",
            "Place your planter somewhere with suitable sunlight and check the water regularly."
        ],
        safety: "Cutting plastic can leave sharp edges. Ask an adult to cut and smooth the bottle."
    },

    "Make a bird feeder from a clean plastic bottle.": {
        description: "Reuse a plastic bottle to create a simple bird-feeding station.",
        materials: [
            "A clean plastic bottle",
            "Bird-safe wooden spoons",
            "Bird seed suitable for local birds",
            "String for hanging"
        ],
        steps: [
            "Wash and dry the bottle completely.",
            "Ask an adult to make suitable openings for the spoons.",
            "Insert the wooden spoons so birds can perch on them.",
            "Add suitable bird seed.",
            "Make a secure hanging loop.",
            "Hang the feeder in a safe, shaded place away from predators.",
            "Clean the feeder regularly and replace damp or spoiled seed."
        ],
        safety: "An adult should make the openings. Use bird-safe food and clean the feeder regularly."
    },

    "Create desk organizers from plastic containers.": {
        description: "Turn empty plastic containers into useful stationery holders.",
        materials: [
            "Clean plastic containers",
            "Scissors or a craft knife",
            "Decorative paper or paint",
            "Glue",
            "Markers"
        ],
        steps: [
            "Wash and dry the plastic containers.",
            "Choose the height you want for your organizer.",
            "Ask an adult to cut the containers if trimming is needed.",
            "Cover the outside with decorative paper or paint.",
            "Let the decoration dry completely.",
            "Arrange the containers together to store pens, pencils and stationery."
        ],
        safety: "Avoid sharp cut edges. An adult should handle cutting tools."
    }

};


// =====================================
// OPEN A DIY TUTORIAL
// =====================================

const tutorialModal = document.getElementById("tutorialModal");
const tutorialTitle = document.getElementById("tutorialTitle");
const tutorialDescription = document.getElementById("tutorialDescription");
const tutorialMaterials = document.getElementById("tutorialMaterials");
const tutorialSteps = document.getElementById("tutorialSteps");
const tutorialSafety = document.getElementById("tutorialSafety");
const closeTutorial = document.getElementById("closeTutorial");

function openTutorial(title, category) {

    const guide = ideaGuides[title];

    tutorialTitle.textContent = title;

    if (guide) {

        tutorialDescription.textContent = guide.description;

        tutorialMaterials.innerHTML = "";

        guide.materials.forEach(material => {
            const li = document.createElement("li");
            li.textContent = material;
            tutorialMaterials.appendChild(li);
        });

        tutorialSteps.innerHTML = "";

        guide.steps.forEach(step => {
            const li = document.createElement("li");
            li.textContent = step;
            tutorialSteps.appendChild(li);
        });

        tutorialSafety.textContent = guide.safety;

    } else {

        tutorialDescription.textContent =
            "This idea uses " + category +
            " waste. Here is a basic reuse preparation guide.";

        tutorialMaterials.innerHTML = "";
        tutorialSteps.innerHTML = "";

        const materials = [
            "Clean and dry " + category + " waste",
            "Decoration materials if needed",
            "Suitable glue or other joining materials",
            "Materials needed for your chosen project"
        ];

        const steps = [
            "Clean the waste material and allow it to dry.",
            "Check that the material is suitable and safe to reuse.",
            "Prepare the material for the project described in the idea.",
            "Assemble and decorate your creation using suitable materials.",
            "Allow adhesives or paint to dry completely.",
            "Check the finished item before using it."
        ];

        materials.forEach(item => {
            const li = document.createElement("li");
            li.textContent = item;
            tutorialMaterials.appendChild(li);
        });

        steps.forEach(item => {
            const li = document.createElement("li");
            li.textContent = item;
            tutorialSteps.appendChild(li);
        });

        tutorialSafety.textContent =
            "Use clean materials. Avoid sharp edges, broken glass, " +
            "and hazardous or contaminated waste. Ask an adult for help with tools.";
    }

    tutorialModal.hidden = false;
    document.body.style.overflow = "hidden";
}


// =====================================
// CLOSE THE TUTORIAL
// =====================================

function closeTutorialPopup() {
    tutorialModal.hidden = true;
    document.body.style.overflow = "";
}

closeTutorial.addEventListener("click", closeTutorialPopup);

tutorialModal.addEventListener("click", function(event) {
    if (event.target === tutorialModal) {
        closeTutorialPopup();
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && !tutorialModal.hidden) {
        closeTutorialPopup();
    }
});
