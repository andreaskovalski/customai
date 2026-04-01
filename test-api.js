// test_api.js
console.log("Проверяем API-ключ OpenAI...");

if (process.env.OPENAI_API_KEY) {
    console.log("Ключ найден!");
    console.log(process.env.OPENAI_API_KEY.slice(0, 8) + "..."); // показываем только начало для проверки
} else {
    console.log("Ключ не найден. Надо установить переменную окружения.");
}